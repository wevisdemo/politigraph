<script setup lang="ts">
import {
	enumBillCreatorType,
	enumBillStatus,
	type BillCreatorType,
	type BillStatus,
	type BillWhere,
	type VoteEventType,
} from '@politigraph/graphql/genql';
import { voteEventOptionalTypes } from '~/constants/bill-event';
import { formatDate } from '~/utils/date';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'Bills | Politigraph Admin',
});

type BillEvent = {
	__typename?: unknown;
	main_bill?: unknown;
	classification?: VoteEventType | null;
	vote_eventsConnection?: {
		totalCount?: unknown;
	};
};

const graphqlClient = useGraphqlClient();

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

const eventCompletenessType: Record<string, string> = {
	DONE: 'มีข้อมูลครบถ้วน',
	NEED_ACTIONS: 'ต้องแก้ไขเพิ่มเติม',
};

const statusOptions = Object.values(enumBillStatus).map((value) => ({
	label: billType[value] ?? value,
	value,
}));
const creatorTypeOptions = Object.values(enumBillCreatorType).map((value) => ({
	label: creatorType[value] ?? value,
	value,
}));
const eventCompletenessOptions = Object.entries(eventCompletenessType).map(
	([value, label]) => ({ label, value }),
);

const {
	filters,
	resetFilters,
	search,
	debouncedSearch,
	handleSearchChange,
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

		const { bills, billsConnection } = await graphqlClient.query({
			bills: {
				__args: {
					where,
					sort: [{ updated_at: 'DESC' }, { created_at: 'DESC' }],
					limit: pagination.value.pageSize,
					offset: offset.value,
				},
				id: true,
				nickname: true,
				status: true,
				title: true,
				creator_type: true,
				proposal_date: true,
				events: {
					__typename: true,

					on_BillMergeEvent: {
						main_bill: { id: true },
					},

					on_BillVoteEvent: {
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
			bills: bills,
			totalCount: billsConnection.aggregate.count.nodes,
		};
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

const isComplete = (data: unknown[]) => {
	const { validCount, total } = getEventCompleteness(data);
	return validCount === total;
};
</script>

<template>
	<UiDatasetPage :breadcrumbs="[{ label: 'Bills' }]" title="Bills">
		<template v-if="data" #sidebar>
			<FormFilterPanel @reset="resetFilters">
				<FormFilterOptions
					v-model="filters.organization"
					label="Propose in Representative Term"
					type="radio"
					name="bills-organization-filter"
					:options="organizationsOption"
				/>
				<FormFilterOptions
					v-model="filters.status"
					label="Status"
					type="radio"
					name="bills-status-filter"
					:options="statusOptions"
				/>
				<FormFilterOptions
					v-model="filters.creatorType"
					label="Creator Type"
					type="radio"
					name="bills-creator-type-filter"
					:options="creatorTypeOptions"
				/>
				<FormFilterOptions
					v-model="filters.eventCompleteness"
					label="Event Completeness"
					type="radio"
					name="bills-event-completeness-filter"
					:options="eventCompletenessOptions"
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
		>
			<template #headings>
				<cv-data-table-heading
					id="sb-title"
					heading="Nickname/Title"
					class="w-2xl"
				/>
				<cv-data-table-heading id="sb-status" heading="Status" />
				<cv-data-table-heading id="sb-creator-type" heading="Creator Type" />
				<cv-data-table-heading id="sb-proposal-date" heading="Proposal Date" />
				<cv-data-table-heading id="sb-events-completeness">
					<div class="flex flex-row items-center gap-1">
						Events
						<UiTooltip>
							<template #content>
								<div class="-ml-2 flex flex-col py-1">
									Event ที่มีข้อมูลครบถ้วน / ทั้งหมด
									<bills-event-completeness-remark class="ml-4" />
								</div>
							</template>
						</UiTooltip>
					</div>
				</cv-data-table-heading>
			</template>
			<template #row="{ row }">
				<cv-data-table-cell>
					<a
						:href="`/admin/bills/${row.id}`"
						class="w-full text-inherit hover:underline"
						>{{ row.nickname != null ? row.nickname : row.title }}</a
					>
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
