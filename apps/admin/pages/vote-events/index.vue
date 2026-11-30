<script setup lang="ts">
import { DocumentPdf16, NotebookReference16 } from '@carbon/icons-vue';
import {
	enumPublishStatus,
	enumVoteEventType,
	type PublishStatus,
	type VoteEventType,
	type VoteEventWhere,
} from '@politigraph/graphql/genql';
import { voteEventTypes } from '~/constants/vote-event';
import { formatDate } from '~/utils/date';
import { getArrayQueryParam, getStringQueryParam } from '~/utils/query';
import { ref } from 'vue';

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

const statusOption = Object.values(enumPublishStatus);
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
	}),
	totalCount: () => data.value?.totalCount,
	watch: [filters],
});

const { data } = await useLazyAsyncData(
	'voteEvents',
	async () => {
		const where = {
			AND: [] as VoteEventWhere[],
		};

		if (debouncedSearch.value) {
			where.AND.push({
				OR: [
					{ title: { contains: debouncedSearch.value } },
					{ nickname: { contains: debouncedSearch.value } },
				],
			});
		}

		if (filters.value.assembly !== 'ALL') {
			const assemblyIds = filters.value.assembly.split('|');
			where.AND.push(
				{ organizations: { all: { id: { in: assemblyIds } } } },
				{
					organizationsConnection: {
						aggregate: { count: { nodes: { eq: assemblyIds.length } } },
					},
				},
			);
		}

		if (filters.value.status !== 'ALL') {
			where.AND.push({
				publish_status: { eq: filters.value.status as PublishStatus },
			});
		}

		const selectedClassifications = filters.value.classification || [];
		const includeNull = selectedClassifications.includes('__NULL__');
		const normalClassifications = selectedClassifications.filter(
			(c) => c !== '__NULL__',
		) as VoteEventType[];

		if (includeNull && normalClassifications.length > 0) {
			where.AND.push({
				OR: [
					{ classification: { in: normalClassifications } },
					{ classification: { eq: null } },
				],
			});
		} else if (includeNull) {
			where.AND.push({ classification: { eq: null } });
		} else if (normalClassifications.length > 0) {
			where.AND.push({ classification: { in: normalClassifications } });
		} else {
			return {
				voteEvents: [],
				totalCount: 0,
			};
		}

		const { voteEvents, voteEventsConnection } = await graphqlClient.query({
			voteEvents: {
				__args: {
					where,
					sort: [{ start_date: 'DESC' }, { created_at: 'DESC' }],
					limit: paginationData.value.pageSize,
					offset: offset.value,
				},
				id: true,
				title: true,
				start_date: true,
				created_at: true,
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
		watch: [paginationData.value, filters.value, debouncedSearch],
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

const organizationsOption = () => {
	const reps =
		organizations.value?.filter(
			(o) => o.classification === 'HOUSE_OF_REPRESENTATIVE',
		) || [];
	const sens =
		organizations.value?.filter(
			(o) => o.classification === 'HOUSE_OF_SENATE',
		) || [];

	const singleOptions =
		organizations.value?.map((o) => ({
			label: `${o.abbreviation ?? ''} ชุดที่ ${o.term ?? '-'}`,
			value: o.id,
			term: o.term ?? 0,
		})) || [];

	const overlappingOptions = reps.flatMap((rep) =>
		sens
			.filter((sen) => isOverlapping(rep, sen))
			.map((sen) => ({
				label: `${rep.abbreviation ?? ''} ชุดที่ ${rep.term ?? '-'}, ${
					sen.abbreviation ?? ''
				} ชุดที่ ${sen.term ?? '-'}`,
				value: `${rep.id}|${sen.id}`,
				term: Math.max(rep.term ?? 0, sen.term ?? 0),
			})),
	);

	singleOptions.sort((a, b) => b.term - a.term);
	overlappingOptions.sort((a, b) => b.term - a.term);

	const allOptions = [...singleOptions, ...overlappingOptions];
	return allOptions;
};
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
				:assemblies-option="[
					{ label: 'All assemblies', value: 'ALL' },
					...(organizationsOption() ?? []).map((o) => ({
						label: o.label,
						value: o.value,
					})),
				]"
				:status-options="[
					{ label: 'All statuses', value: 'ALL' },
					...statusOption.map((status) => ({
						label: status,
						value: status,
					})),
				]"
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
				>
					<template #headings>
						<cv-data-table-heading
							id="sb-title"
							heading="Title"
							order="ascending"
							class="w-2xl"
						/>
						<cv-data-table-heading id="sb-votingdate" heading="Voting Date" />
						<cv-data-table-heading id="sb-createdat" heading="Created At" />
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
