<script setup lang="ts">
import { Add16 } from '@carbon/icons-vue';
import { enumOrganizationType } from '@politigraph/graphql/genql';
import { organizationTypeLabel } from '~/constants/organization';
import { formatDate } from '~/utils/date';
import { fetchSortedPage } from '~/utils/sorted-page';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'Organizations | Politigraph Admin',
});

const graphqlClient = useGraphqlClient();

const classificationOptions = Object.values(enumOrganizationType).map(
	(value) => ({ label: organizationTypeLabel[value] ?? value, value }),
);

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
	filters: { classification: 'ALL' },
	sort: {
		keys: ['name', 'created_at', 'updated_at'],
		default: { key: 'name', order: 'ascending' },
	},
});

const { data, status } = await useLazyAsyncData(
	'organizations',
	async () => {
		const where: Record<string, unknown> = {};

		if (debouncedSearch.value) {
			where.name = {
				contains: debouncedSearch.value,
			};
		}

		if (filters.value.classification !== 'ALL') {
			where.classification = {
				eq: filters.value.classification,
			};
		}

		const { nodes, totalCount } = await fetchSortedPage(
			{
				sort: sort.value,
				nullableKeys: ['updated_at'],
				where,
				offset: offset.value,
				limit: pagination.value.pageSize,
			},
			async (where, offset, limit) => {
				const { organizations, organizationsConnection } =
					await graphqlClient.query({
						organizations: {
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
							name: true,
							image: true,
							color: true,
							classification: true,
							founding_date: true,
							dissolution_date: true,
							created_at: true,
							updated_at: true,
						},
						organizationsConnection: {
							__args: { where },
							aggregate: {
								count: {
									nodes: true,
								},
							},
						},
					});

				return {
					nodes: organizations,
					totalCount: organizationsConnection.aggregate.count.nodes,
				};
			},
		);

		return { organizations: nodes, totalCount };
	},
	{
		watch: [queryKey],
	},
);
</script>

<template>
	<UiDatasetPage :breadcrumbs="[{ label: 'Organizations' }]">
		<template #header>
			<h1 class="mb-4 mt-4 font-normal">Organizations</h1>
			<OrganizationHowToLink class="mb-8" />
		</template>
		<template v-if="data" #sidebar>
			<FormFilterPanel @reset="resetFilters">
				<FormFilterOptions
					v-model="filters.classification"
					label="Classification"
					type="radio"
					name="organization-classification-filter"
					:options="classificationOptions"
				/>
			</FormFilterPanel>
		</template>
		<UiDataTable
			v-model:page="pagination.page"
			v-model:page-size="pagination.pageSize"
			title="Organizations"
			helper-text="ข้อมูลองค์กรทั้งหมด"
			:rows="data?.organizations"
			:total-count="data?.totalCount"
			:loading="status === 'pending'"
			:initial-search-value="search"
			@search="handleSearchChange"
			@sort="handleSort"
		>
			<template #actions>
				<cv-button
					:icon="Add16"
					@click="() => $router.push('/organizations/new')"
				>
					New Organization
				</cv-button>
			</template>
			<template #headings>
				<cv-data-table-heading
					id="sb-name"
					name="name"
					heading="Name"
					class="w-md"
					:order="columnOrders.name ?? 'none'"
					sortable
				/>
				<cv-data-table-heading id="sb-image" heading="Image" />
				<cv-data-table-heading id="sb-color" heading="Color" />
				<cv-data-table-heading
					id="sb-classification"
					heading="Classification"
				/>
				<cv-data-table-heading
					id="sb-founding-date"
					heading="Founding Date"
					class="min-w-36 whitespace-nowrap"
				/>
				<cv-data-table-heading
					id="sb-dissolution-date"
					heading="Dissolution Date"
					class="min-w-36 whitespace-nowrap"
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
			</template>
			<template #row="{ row }">
				<cv-data-table-cell>
					<UiVisitedLink :href="`/admin/organizations/${row.id}`">{{
						row.name
					}}</UiVisitedLink>
				</cv-data-table-cell>
				<cv-data-table-cell>
					<div
						v-if="row.image"
						class="flex size-8 items-center justify-center overflow-hidden rounded-full border border-gray-300 bg-[#F4F4F4]"
					>
						<img :src="row.image" class="size-8 rounded-full object-cover" />
					</div>
				</cv-data-table-cell>
				<cv-data-table-cell>
					<div
						v-if="row.color"
						class="size-8 rounded-full border border-gray-300"
						:style="{ backgroundColor: row.color }"
					/>
				</cv-data-table-cell>
				<cv-data-table-cell>
					{{ organizationTypeLabel[row.classification] ?? row.classification }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.founding_date) ?? '-' }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.dissolution_date) ?? '-' }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.created_at) ?? '-' }}
				</cv-data-table-cell>
				<cv-data-table-cell class="text-nowrap">
					{{ formatDate(row.updated_at) ?? '-' }}
				</cv-data-table-cell>
			</template>
		</UiDataTable>
	</UiDatasetPage>
</template>
