<script setup lang="ts">
import { enumOrganizationType } from '@politigraph/graphql/genql';
import { organizationTypeLabel } from '~/constants/organization';
import { formatDate } from '~/utils/date';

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
	pagination,
	offset,
	queryKey,
} = useListQuery({
	filters: { classification: 'ALL' },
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

		const { organizations, organizationsConnection } =
			await graphqlClient.query({
				organizations: {
					__args: {
						where,
						sort: [{ name: 'ASC' }, { created_at: 'DESC' }],
						limit: pagination.value.pageSize,
						offset: offset.value,
					},
					id: true,
					name: true,
					image: true,
					color: true,
					classification: true,
					founding_date: true,
					dissolution_date: true,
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
			organizations,
			totalCount: organizationsConnection.aggregate.count.nodes,
		};
	},
	{
		watch: [queryKey],
	},
);
</script>

<template>
	<UiDatasetPage
		:breadcrumbs="[{ label: 'Organizations' }]"
		title="Organizations"
	>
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
		>
			<template #headings>
				<cv-data-table-heading id="sb-name" heading="Name" class="w-md" />
				<cv-data-table-heading id="sb-image" heading="Image" />
				<cv-data-table-heading id="sb-color" heading="Color" />
				<cv-data-table-heading
					id="sb-classification"
					heading="Classification"
				/>
				<cv-data-table-heading id="sb-founding-date" heading="Founding Date" />
				<cv-data-table-heading
					id="sb-dissolution-date"
					heading="Dissolution Date"
				/>
			</template>
			<template #row="{ row }">
				<cv-data-table-cell>
					<a
						:href="`/admin/organizations/${row.id}`"
						class="w-full text-inherit hover:underline"
						>{{ row.name }}</a
					>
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
			</template>
		</UiDataTable>
	</UiDatasetPage>
</template>
