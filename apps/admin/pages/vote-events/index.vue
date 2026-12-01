<script setup lang="ts">
import { DocumentPdf16, NotebookReference16 } from '@carbon/icons-vue';
import { enumVoteEventType } from '@politigraph/graphql/genql';
import type { FilterOption } from '~/components/form/filter-options.vue';
import { voteEventTypes } from '~/constants/vote-event';
import { formatDate, getLatestDate } from '~/utils/date';
import { getArrayQueryParam, getStringQueryParam } from '~/utils/query';
import { buildVoteEventWhere } from '~/utils/vote-event-where';
import { computed, ref } from 'vue';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'Vote Events | Politigraph Admin',
});

const route = useRoute();
const graphqlClient = useGraphqlClient();

const { debouncedSearch, handleSearchChange } = useDebouncedSearch({
	onDebouncedChange: () => {
		paginationData.value.page = 1;
	},
});

const statusOptions: FilterOption[] = [
	{ label: 'All statuses', value: 'ALL' },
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

const filters = ref({
	assembly: getStringQueryParam(route.query.assembly, 'ALL'),
	status: getStringQueryParam(route.query.status, 'ALL'),
	classification: getArrayQueryParam(
		route.query.classification,
		classificationOption,
	),
});

if (filters.value.classification.length === 0) {
	filters.value.classification = [...classificationOption];
}

const sortKeys = ['start_date', 'created_at', 'updated_at'] as const;
type SortKey = (typeof sortKeys)[number];
type SortOrder = 'ascending' | 'descending';

const defaultSort = { key: 'start_date', order: 'descending' } as const;
const querySortKey = getStringQueryParam(route.query.sortBy);

const sort = ref<{ key: SortKey; order: SortOrder }>({
	key: sortKeys.find((key) => key === querySortKey) ?? defaultSort.key,
	order:
		getStringQueryParam(route.query.sortOrder) === 'asc'
			? 'ascending'
			: 'descending',
});
// Only written for the sorted column: Carbon's third click emits 'none', which
// is turned into ascending here and pushed back to the heading via its order prop
const columnOrders = ref<Partial<Record<SortKey, SortOrder>>>({
	[sort.value.key]: sort.value.order,
});

const handleSort = ({ name, order }: { name?: SortKey; order: string }) => {
	if (!name) return;

	const nextOrder = order === 'descending' ? 'descending' : 'ascending';

	columnOrders.value[name] = nextOrder;

	if (name !== sort.value.key || nextOrder !== sort.value.order) {
		sort.value = { key: name, order: nextOrder };
	}
};

const {
	offset,
	numberOfPage,
	paginationData,
	handlePageChange,
	handlePageSizeChange,
} = usePaginationQuery({
	getExtraQuery: () => ({
		assembly:
			filters.value.assembly !== 'ALL' ? filters.value.assembly : undefined,
		status: filters.value.status !== 'ALL' ? filters.value.status : undefined,
		classification:
			filters.value.classification.length > 0 &&
			filters.value.classification.length !== classificationOption.length
				? filters.value.classification
				: undefined,
		sortBy: sort.value.key !== defaultSort.key ? sort.value.key : undefined,
		sortOrder:
			sort.value.key !== defaultSort.key ||
			sort.value.order !== defaultSort.order
				? sort.value.order === 'ascending'
					? 'asc'
					: 'desc'
				: undefined,
	}),
	totalCount: () => data.value?.totalCount,
	watch: [filters, sort],
});

const { data } = await useLazyAsyncData(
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
					limit: paginationData.value.pageSize,
					offset: offset.value,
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
			voteEvents,
			totalCount: voteEventsConnection.aggregate.count.nodes,
		};
	},
	{
		watch: [paginationData.value, filters.value, debouncedSearch, sort],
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
		{ label: 'All assemblies', value: 'ALL' },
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
	<cv-breadcrumb no-trailing-slash>
		<cv-breadcrumb-item><a href="/admin">Datasets</a></cv-breadcrumb-item>
		<cv-breadcrumb-item>Vote Events</cv-breadcrumb-item>
	</cv-breadcrumb>
	<h1 class="mb-4 mt-4 font-normal">Vote Events</h1>
	<VoteEventHowToLink class="mb-8" />
	<cv-data-table-skeleton
		v-if="!data"
		title="Vote Events"
		helper-text="การลงมติทั้งหมด"
	/>
	<div v-else class="relative">
		<div class="flex flex-col items-start gap-12 md:flex-row">
			<VoteEventFilter
				v-model:filters="filters"
				class="w-xs sticky top-16 -mr-4 max-h-[calc(100dvh-5rem)] shrink-0 overflow-y-auto pr-4"
				:assemblies-option="assemblyOptions"
				:status-options="statusOptions"
				:classification-option="[
					...classificationOption.map((c) => ({
						label: voteEventTypeLabel[c],
						value: c,
					})),
				]"
			/>
			<div class="w-full min-w-0 overflow-x-auto">
				<cv-data-table
					title="Vote Events"
					helper-text="การลงมติทั้งหมด"
					@search="handleSearchChange"
					@sort="handleSort"
				>
					<template #headings>
						<cv-data-table-heading
							id="sb-title"
							heading="Title"
							order="ascending"
							class="w-2xl"
						/>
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
					<template #data>
						<cv-data-table-row
							v-for="row in data.voteEvents"
							:id="row.id"
							:key="row.id"
							:value="row.id"
							class="cursor-pointer"
						>
							<cv-data-table-cell>
								<a
									:href="`./vote-events/${row.id}`"
									class="w-full text-inherit hover:underline"
									>{{ row.title }}</a
								>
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
									<span
										v-for="org in row.organizations"
										:key="org.abbreviation ?? ''"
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
										<cv-icon-button
											kind="ghost"
											:icon="
												url.includes('.pdf')
													? DocumentPdf16
													: NotebookReference16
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
						</cv-data-table-row>
					</template>
				</cv-data-table>
				<ui-pagination
					:page="paginationData.page"
					:page-size="paginationData.pageSize"
					:total-count="data.totalCount ?? 0"
					:number-of-page="numberOfPage"
					@on-page-change="handlePageChange"
					@on-page-size-change="handlePageSizeChange"
				/>
			</div>
		</div>
	</div>
</template>
