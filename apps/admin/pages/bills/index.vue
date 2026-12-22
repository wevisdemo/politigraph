<script setup lang="ts">
import {
	enumBillCreatorType,
	enumBillStatus,
	type BillCreatorType,
	type BillStatus,
	type BillWhere,
	type VoteEventType,
} from '@politigraph/graphql/genql';
import type { FilterOption } from '~/components/form/filter-options.vue';
import { voteEventOptionalTypes } from '~/constants/bill-event';
import { formatDate, getLatestDate } from '~/utils/date';
import { fetchSortedPage } from '~/utils/sorted-page';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'Bills | Politigraph Admin',
});

type BillEvent = {
	__typename?: unknown;
	main_bill?: unknown;
	updated_at?: string | null;
	classification?: VoteEventType | null;
	vote_eventsConnection?: {
		totalCount?: unknown;
	};
};

const graphqlClient = useGraphqlClient();

const howToUrl =
	'https://puwevis.notion.site/politigraphadmin#3e68d904e0de805588a7e8641b3ef11b';

const billType: Record<string, string> = {
	IN_PROGRESS: 'กำลังดำเนินการ',
	MERGED: 'ถูกรวมร่าง',
	ENACTED: 'ออกเป็นกฎหมาย',
	REJECTED: 'ตกไป',
};

const creatorType: Record<string, string> = {
	POLITICIAN: 'สมาชิกรัฐสภา',
	ASSEMBLY: 'คณะรัฐมนตรี',
	PEOPLE: 'ประชาชน',
	UNKNOWN: 'อื่นๆ / ไม่พบข้อมูล',
};

const eventCompletenessOptions: FilterOption[] = [
	{ label: 'ข้อมูลสมบูรณ์', value: 'DONE', class: 'text-success' },
	{ label: 'ข้อมูลไม่สมบูรณ์', value: 'NEED_ACTIONS', icon: 'warning' },
];

const statusOptions = Object.values(enumBillStatus).map((value) => ({
	label: billType[value] ?? value,
	value,
}));
const creatorTypeOptions = Object.values(enumBillCreatorType).map((value) => ({
	label: creatorType[value] ?? value,
	value,
}));

const {
	filters,
	resetFilters,
	search,
	debouncedSearch,
	handleSearchChange,
	sort,
	columnOrders,
	handleSort,
	pagination,
	offset,
	queryKey,
} = useListQuery({
	filters: {
		organization: 'ALL',
		status: 'ALL',
		creatorType: 'ALL',
		eventCompleteness: 'ALL',
	},
	sort: {
		keys: ['proposal_date', 'created_at', 'updated_at'],
		default: { key: 'proposal_date', order: 'descending' },
	},
});

const { data, status } = await useLazyAsyncData(
	'bills',
	async () => {
		const where = {
			AND: [] as BillWhere[],
		};

		if (debouncedSearch.value) {
			where.AND.push({
				OR: [
					{ title: { contains: debouncedSearch.value } },
					{ nickname: { contains: debouncedSearch.value } },
				],
			});
		}

		if (filters.value.organization !== 'ALL') {
			if (filters.value.organization === 'อื่นๆ') {
				where.AND.push({
					organizationsConnection: {
						aggregate: { count: { nodes: { eq: 0 } } },
					},
				});
			} else {
				where.AND.push({
					organizations: { some: { id: { eq: filters.value.organization } } },
				});
			}
		}

		if (filters.value.status !== 'ALL') {
			where.AND.push({ status: { eq: filters.value.status as BillStatus } });
		}

		if (filters.value.creatorType !== 'ALL') {
			where.AND.push({
				creator_type: { eq: filters.value.creatorType as BillCreatorType },
			});
		}

		const selectedCompleteness = filters.value.eventCompleteness;

		if (selectedCompleteness !== 'ALL') {
			const needActionsEvent: BillWhere = {
				OR: [
					{
						events: {
							some: { BillMergeEvent: { main_bill: null } },
						},
					},
					{
						events: {
							some: {
								BillVoteEvent: {
									OR: [
										{ classification: { eq: null } },
										{ NOT: { classification: { in: voteEventOptionalTypes } } },
									],
									vote_eventsConnection: {
										aggregate: {
											count: {
												nodes: {
													eq: 0,
												},
											},
										},
									},
								},
							},
						},
					},
				],
			};

			if (selectedCompleteness === 'NEED_ACTIONS') {
				where.AND.push(needActionsEvent);
			} else if (selectedCompleteness === 'DONE') {
				where.AND.push({ NOT: needActionsEvent });
			}
		}

		const { nodes, totalCount } = await fetchSortedPage(
			{
				sort: sort.value,
				nullableKeys: ['proposal_date', 'updated_at'],
				where,
				offset: offset.value,
				limit: pagination.value.pageSize,
			},
			async (where, offset, limit) => {
				const { bills, billsConnection } = await graphqlClient.query({
					bills: {
						__args: {
							where,
							sort: [
								{
									[sort.value.key]:
										sort.value.order === 'ascending' ? 'ASC' : 'DESC',
								},
								{ created_at: 'DESC' },
							],
							limit,
							offset,
						},
						id: true,
						nickname: true,
						status: true,
						title: true,
						creator_type: true,
						proposal_date: true,
						created_at: true,
						updated_at: true,
						events: {
							__typename: true,

							on_BillEnactEvent: { updated_at: true },
							on_BillRejectEvent: { updated_at: true },
							on_BillRoyalAssentEvent: { updated_at: true },

							on_BillMergeEvent: {
								updated_at: true,
								main_bill: { id: true },
							},

							on_BillVoteEvent: {
								updated_at: true,
								classification: true,
								vote_events: {
									votesConnection: {
										totalCount: true,
									},
								},
								vote_eventsConnection: {
									totalCount: true,
								},
							},
						},
					},
					billsConnection: {
						__args: { where },
						aggregate: {
							count: {
								nodes: true,
							},
						},
					},
				});

				return {
					nodes: bills,
					totalCount: billsConnection.aggregate.count.nodes,
				};
			},
		);

		return { bills: nodes, totalCount };
	},
	{
		watch: [queryKey],
	},
);

const { data: organizations } = await useAsyncData(
	'bills-filter-organizations',
	async () => {
		const result = await graphqlClient.query({
			organizations: {
				__args: {
					where: {
						classification: {
							in: ['HOUSE_OF_REPRESENTATIVE'],
						},
					},
				},
				id: true,
				abbreviation: true,
				term: true,
				classification: true,
				founding_date: true,
				dissolution_date: true,
			},
		});

		const orgs = result.organizations ?? [];
		orgs.sort((a, b) => Number(b.term) - Number(a.term));
		return orgs;
	},
	{ server: false },
);

const organizationsOption = computed(
	() =>
		organizations.value
			?.map((o) => ({
				label: `${o.abbreviation ?? ''} ชุดที่ ${o.term ?? '-'}`,
				value: o.id,
				term: o.term ?? 0,
			}))
			.sort((a, b) => b.term - a.term) || [],
);

const getEventCompleteness = (data: unknown[]) => {
	const total = data.length;

	const validCount = data.reduce<number>((count, item) => {
		if (typeof item !== 'object' || item === null) return count;

		const event = item as BillEvent;

		if (event.__typename === 'BillMergeEvent' && event.main_bill === null) {
			return count - 1;
		}

		if (
			event.__typename === 'BillVoteEvent' &&
			!isVoteEventOptional(event.classification) &&
			event.vote_eventsConnection?.totalCount === 0
		) {
			return count - 1;
		}

		return count;
	}, total);

	return { validCount, total };
};

const formatCompleteness = (data: unknown[]) => {
	const { validCount, total } = getEventCompleteness(data);
	return `${validCount}/${total}`;
};

const formatLastUpdated = (updatedAt: string | null, events: BillEvent[]) =>
	formatDate(
		getLatestDate(updatedAt, ...events.map(({ updated_at }) => updated_at)),
	) ?? '-';

const isComplete = (data: unknown[]) => {
	const { validCount, total } = getEventCompleteness(data);
	return validCount === total;
};
</script>

<template>
	<UiDatasetPage :breadcrumbs="[{ label: 'Bills' }]">
		<template #header>
			<h1 class="mb-4 mt-4 font-normal">Bills</h1>
			<UiExternalLink :href="howToUrl" class="mb-8 w-fit">
				อ่านวิธีตรวจสอบข้อมูลร่างกฎหมาย
			</UiExternalLink>
		</template>
		<template v-if="data" #sidebar>
			<FormFilterPanel @reset="resetFilters">
				<FormFilterOptions
					v-model="filters.eventCompleteness"
					label="Event Completeness"
					type="radio"
					name="bills-event-completeness-filter"
					:options="eventCompletenessOptions"
				/>
				<FormFilterOptions
					v-model="filters.status"
					label="Status"
					type="radio"
					name="bills-status-filter"
					:options="statusOptions"
				/>
				<FormFilterOptions
					v-model="filters.organization"
					label="Propose in Representative Term"
					type="radio"
					name="bills-organization-filter"
					:options="organizationsOption"
				/>
				<FormFilterOptions
					v-model="filters.creatorType"
					label="Creator Type"
					type="radio"
					name="bills-creator-type-filter"
					:options="creatorTypeOptions"
				/>
			</FormFilterPanel>
		</template>
		<UiDataTable
			v-model:page="pagination.page"
			v-model:page-size="pagination.pageSize"
			title="Bills"
			helper-text="กฏหมายและร่างกฏหมาย"
			:rows="data?.bills"
			:total-count="data?.totalCount"
			:loading="status === 'pending'"
			:initial-search-value="search"
			@search="handleSearchChange"
			@sort="handleSort"
		>
			<template #headings>
				<cv-data-table-heading
					id="sb-title"
					heading="Nickname/Title"
					class="w-2xl"
				/>
				<cv-data-table-heading id="sb-status" heading="Status" />
				<cv-data-table-heading id="sb-creator-type" heading="Creator Type" />
				<cv-data-table-heading
					id="sb-proposal-date"
					name="proposal_date"
					heading="Proposal Date"
					class="min-w-38"
					:order="columnOrders.proposal_date ?? 'none'"
					sortable
				/>
				<cv-data-table-heading
					id="sb-created-at"
					name="created_at"
					heading="Created At"
					class="min-w-36"
					:order="columnOrders.created_at ?? 'none'"
					sortable
				/>
				<cv-data-table-heading
					id="sb-updated-at"
					name="updated_at"
					heading="Last Updated"
					class="min-w-36"
					:order="columnOrders.updated_at ?? 'none'"
					sortable
				/>
				<cv-data-table-heading id="sb-events-completeness" class="px-4">
					<div class="flex flex-row items-center gap-1">
						Events
						<UiTooltip>
							<template #content>
								<div class="-ml-2 flex flex-col py-1">
									Event ที่ข้อมูลสมบูรณ์ / ทั้งหมด
									<bills-event-completeness-remark class="ml-4" />
								</div>
							</template>
						</UiTooltip>
					</div>
				</cv-data-table-heading>
			</template>
			<template #row="{ row }">
				<cv-data-table-cell>
					<UiVisitedLink :href="`/admin/bills/${row.id}`">{{
						row.nickname != null ? row.nickname : row.title
					}}</UiVisitedLink>
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ billType[row.status] }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ creatorType[row.creator_type] }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.proposal_date) }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.created_at) }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatLastUpdated(row.updated_at, row.events) }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					<p
						class="flex items-center gap-2 text-sm"
						:class="{ 'text-success': isComplete(row.events) }"
					>
						{{ formatCompleteness(row.events) }}
						<UiStatusIcon v-if="!isComplete(row.events)" kind="warning" />
					</p>
				</cv-data-table-cell>
			</template>
		</UiDataTable>
	</UiDatasetPage>
</template>
