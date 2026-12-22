<script setup lang="ts">
import { DocumentPdf16, NotebookReference16 } from '@carbon/icons-vue';
import { enumVoteEventType } from '@politigraph/graphql/genql';
import type { FilterOption } from '~/components/form/filter-options.vue';
import { voteEventTypes } from '~/constants/vote-event';
import { formatDate, getLatestDate } from '~/utils/date';
import { fetchSortedPage } from '~/utils/sorted-page';
import { buildVoteEventWhere } from '~/utils/vote-event-where';
import { computed } from 'vue';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'Vote Events | Politigraph Admin',
});

const graphqlClient = useGraphqlClient();

const statusOptions: FilterOption[] = [
	{
		label: 'PUBLISHED',
		value: 'PUBLISHED',
		helperText: 'เผยแพร่',
		class: publishStatusTextClass.PUBLISHED,
		children: [
			{ label: 'ข้อมูลสมบูรณ์', value: 'PUBLISHED_COMPLETE' },
			{ label: 'ข้อมูลไม่สมบูรณ์', value: 'PUBLISHED_INCOMPLETE' },
		],
	},
	{
		label: 'UNPUBLISHED',
		value: 'UNPUBLISHED',
		helperText: 'ไม่พบ error แต่ไม่เผยแพร่',
	},
	{
		label: 'ERROR',
		value: 'ERROR',
		helperText: 'มีข้อผิดพลาดที่ต้องแก้ไข',
		class: publishStatusTextClass.ERROR,
	},
];
const classificationOption = [...Object.values(enumVoteEventType), '__NULL__'];
const voteEventTypeLabel: Record<string, string> = {
	...Object.fromEntries(voteEventTypes.map((t) => [t.value, t.label])),
	__NULL__: 'ไม่ระบุ',
};

const classificationOptions = classificationOption.map((value) => ({
	label: voteEventTypeLabel[value] ?? value,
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
		assembly: 'ALL',
		status: 'ALL',
		classification: classificationOption,
	},
	sort: {
		keys: ['start_date', 'created_at', 'updated_at'],
		default: { key: 'start_date', order: 'descending' },
	},
});

const { data, status } = await useLazyAsyncData(
	'voteEvents',
	async () => {
		const where = buildVoteEventWhere({
			...filters.value,
			search: debouncedSearch.value,
		});

		if (!where) {
			return {
				voteEvents: [],
				totalCount: 0,
			};
		}

		const { nodes, totalCount } = await fetchSortedPage(
			{
				sort: sort.value,
				nullableKeys: ['start_date', 'updated_at'],
				where,
				offset: offset.value,
				limit: pagination.value.pageSize,
			},
			async (where, offset, limit) => {
				const { voteEvents, voteEventsConnection } = await graphqlClient.query({
					voteEvents: {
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
						title: true,
						start_date: true,
						created_at: true,
						updated_at: true,
						votesConnection: {
							aggregate: { node: { updated_at: { max: true } } },
						},
						result: true,
						publish_status: true,
						classification: true,
						organizations: {
							id: true,
							abbreviation: true,
							term: true,
						},
						links: {
							__args: {
								sort: [{ note: 'ASC' }],
							},
							note: true,
							url: true,
						},
					},
					voteEventsConnection: {
						__args: { where },
						aggregate: {
							count: {
								nodes: true,
							},
						},
					},
				});

				return {
					nodes: voteEvents,
					totalCount: voteEventsConnection.aggregate.count.nodes,
				};
			},
		);

		return { voteEvents: nodes, totalCount };
	},
	{
		watch: [queryKey],
	},
);

const { data: organizations } = await useAsyncData(
	'vote-events-filter-organizations',
	async () => {
		const result = await graphqlClient.query({
			organizations: {
				__args: {
					where: {
						classification: {
							in: ['HOUSE_OF_REPRESENTATIVE', 'HOUSE_OF_SENATE'],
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

const isOverlapping = (
	orgA: { founding_date: string | null; dissolution_date: string },
	orgB: { founding_date: string | null; dissolution_date: string },
) => {
	const startA = orgA.founding_date ? new Date(orgA.founding_date) : Date.now();
	const endA = orgA.dissolution_date
		? new Date(orgA.dissolution_date)
		: new Date();
	const startB = orgB.founding_date ? new Date(orgB.founding_date) : Date.now();
	const endB = orgB.dissolution_date
		? new Date(orgB.dissolution_date)
		: new Date();
	return startA <= endB && startB <= endA;
};

const assemblyOptions = computed<FilterOption[]>(() => {
	const reps =
		organizations.value?.filter(
			(o) => o.classification === 'HOUSE_OF_REPRESENTATIVE',
		) ?? [];
	const sens =
		organizations.value?.filter(
			(o) => o.classification === 'HOUSE_OF_SENATE',
		) ?? [];
	const termOptions = (orgs: typeof reps) =>
		orgs.map((o) => ({ label: `ชุดที่ ${o.term ?? '-'}`, value: o.id }));
	const fullLabel = (o: (typeof reps)[number]) =>
		`${o.abbreviation ?? ''} ชุดที่ ${o.term ?? '-'}`;

	return [
		{
			label: 'สส.',
			value: 'HOUSE_OF_REPRESENTATIVE',
			children: termOptions(reps),
		},
		{ label: 'สว.', value: 'HOUSE_OF_SENATE', children: termOptions(sens) },
		{
			label: 'สภาร่วม (ลงมติร่วมกัน)',
			value: 'JOINT_SITTING',
			children: reps.flatMap((rep) =>
				sens
					.filter((sen) => isOverlapping(rep, sen))
					.map((sen) => ({
						label: `${fullLabel(rep)}, ${fullLabel(sen)}`,
						value: `${rep.id}|${sen.id}`,
					})),
			),
		},
	];
});
</script>

<template>
	<UiDatasetPage :breadcrumbs="[{ label: 'Vote Events' }]">
		<template #header>
			<h1 class="mb-4 mt-4 font-normal">Vote Events</h1>
			<VoteEventHowToLink class="mb-8" />
		</template>
		<template v-if="data" #sidebar>
			<FormFilterPanel @reset="resetFilters">
				<FormFilterOptions
					v-model="filters.status"
					label="Status"
					type="radio"
					name="vote-event-status-filter"
					:options="statusOptions"
				/>
				<FormFilterOptions
					v-model="filters.classification"
					label="Classification"
					type="multi-select"
					name="vote-event-classification-filter"
					:options="classificationOptions"
				/>
				<FormFilterOptions
					v-model="filters.assembly"
					label="Assembly"
					type="radio"
					name="vote-event-assembly-filter"
					:options="assemblyOptions"
				/>
			</FormFilterPanel>
		</template>
		<UiDataTable
			v-model:page="pagination.page"
			v-model:page-size="pagination.pageSize"
			title="Vote Events"
			helper-text="การลงมติทั้งหมด"
			:rows="data?.voteEvents"
			:total-count="data?.totalCount"
			:loading="status === 'pending'"
			:initial-search-value="search"
			@search="handleSearchChange"
			@sort="handleSort"
		>
			<template #headings>
				<cv-data-table-heading id="sb-title" heading="Title" class="w-2xl" />
				<cv-data-table-heading
					id="sb-votingdate"
					name="start_date"
					heading="Voting Date"
					class="min-w-36"
					:order="columnOrders.start_date ?? 'none'"
					sortable
				/>
				<cv-data-table-heading
					id="sb-createdat"
					name="created_at"
					heading="Created At"
					class="min-w-36"
					:order="columnOrders.created_at ?? 'none'"
					sortable
				/>
				<cv-data-table-heading
					id="sb-updatedat"
					name="updated_at"
					heading="Last Updated"
					class="min-w-36"
					:order="columnOrders.updated_at ?? 'none'"
					sortable
				/>
				<cv-data-table-heading id="sb-assembly" heading="Assemblies" />
				<cv-data-table-heading id="sb-result" heading="Result" />
				<cv-data-table-heading id="sb-link" heading="Links" />
				<cv-data-table-heading id="sb-status" heading="Status" />
			</template>
			<template #row="{ row }">
				<cv-data-table-cell>
					<UiVisitedLink :href="`/admin/vote-events/${row.id}`">{{
						row.title
					}}</UiVisitedLink>
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.start_date) }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.created_at) }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{
						formatDate(
							getLatestDate(
								row.updated_at,
								row.votesConnection.aggregate.node?.updated_at.max,
							),
						) ?? '-'
					}}
				</cv-data-table-cell>
				<cv-data-table-cell>
					<div class="flex flex-col justify-evenly">
						<span v-for="org in row.organizations" :key="org.abbreviation ?? ''"
							>{{ org.abbreviation }} ชุดที่ {{ org.term }}</span
						>
					</div>
				</cv-data-table-cell>
				<cv-data-table-cell
					class="max-w-26 overflow-hidden text-ellipsis whitespace-nowrap"
				>
					{{ row.result }}
				</cv-data-table-cell>
				<cv-data-table-cell>
					<div class="flex flex-row gap-1">
						<a
							v-for="({ url, note }, i) in row.links"
							:key="i"
							:href="url"
							target="_blank"
							@click.stop
						>
							<UiIconButton
								kind="ghost"
								:icon="
									url.includes('.pdf') ? DocumentPdf16 : NotebookReference16
								"
								size="sm"
								:label="note"
							/>
						</a>
					</div>
				</cv-data-table-cell>
				<cv-data-table-cell>
					<PublishStatusLabel :status="row.publish_status" />
				</cv-data-table-cell>
			</template>
		</UiDataTable>
	</UiDatasetPage>
</template>
