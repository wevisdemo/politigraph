<script setup lang="ts">
import { Add16 } from '@carbon/icons-vue';
import { enumPublishStatus } from '@politigraph/graphql/genql';
import { formatDate } from '~/utils/date';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'People | Politigraph Admin',
});

const graphqlClient = useGraphqlClient();

const statusOptions = [
	enumPublishStatus.PUBLISHED,
	enumPublishStatus.UNPUBLISHED,
].map((status) => ({ label: status, value: status }));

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
	filters: { status: 'ALL', membership: 'ALL' },
});

const partyMembershipCondition = {
	end_date: { eq: null },
	post: {
		organization: { classification: { eq: 'POLITICAL_PARTY' as const } },
	},
};

const { data, status } = await useLazyAsyncData(
	'people',
	async () => {
		const where: Record<string, unknown> = {};
		const andClauses: Record<string, unknown>[] = [];

		andClauses.push(
			...debouncedSearch.value
				.split(/\s+/)
				.filter(Boolean)
				.map((term) => ({
					OR: [
						{ firstname: { contains: term } },
						{ middlename: { contains: term } },
						{ lastname: { contains: term } },
					],
				})),
		);

		if (filters.value.status !== 'ALL') {
			andClauses.push({
				publish_status: { eq: filters.value.status },
			});
		}

		if (filters.value.membership === 'PARTY_CONFLICT') {
			andClauses.push({
				memberships: { some: partyMembershipCondition },
			});
			andClauses.push({
				NOT: {
					memberships: { single: partyMembershipCondition },
				},
			});
		}

		if (filters.value.membership === 'NO_PARTY_REPRESENTATIVE') {
			andClauses.push({
				memberships: {
					some: {
						end_date: { eq: null },
						post: {
							organization: {
								classification: {
									eq: 'HOUSE_OF_REPRESENTATIVE' as const,
								},
							},
						},
					},
				},
			});
			andClauses.push({
				memberships: { none: partyMembershipCondition },
			});
		}

		if (andClauses.length > 0) {
			where.AND = andClauses;
		}

		const { people, peopleConnection } = await graphqlClient.query({
			people: {
				__args: {
					where: andClauses.length > 0 ? where : undefined,
					limit: pagination.value.pageSize,
					offset: offset.value,
				},
				id: true,
				name: true,
				created_at: true,
				updated_at: true,
				publish_status: true,
				memberships: {
					__args: {
						where: { end_date: { eq: null } },
					},
					id: true,
					post: {
						id: true,
						label: true,
					},
				},
			},
			peopleConnection: {
				__args: {
					where: andClauses.length > 0 ? where : undefined,
				},
				aggregate: {
					count: {
						nodes: true,
					},
				},
			},
		});
		return {
			people,
			totalCount: peopleConnection.aggregate.count.nodes,
		};
	},
	{
		watch: [queryKey],
	},
);

const membershipOptions = [
	{
		label: 'ปัจจุบันสังกัดมากกว่า 1 พรรค (ข้อมูลผิด)',
		value: 'PARTY_CONFLICT',
	},
	{
		label: 'เป็นสส.อยู่แต่ไม่ได้สังกัดพรรค (ข้อมูลขาด)',
		value: 'NO_PARTY_REPRESENTATIVE',
	},
];
</script>

<template>
	<UiDatasetPage :breadcrumbs="[{ label: 'People' }]" title="People">
		<template v-if="data" #sidebar>
			<FormFilterPanel @reset="resetFilters">
				<FormFilterOptions
					v-model="filters.membership"
					label="Membership"
					type="radio"
					name="people-membership-filter"
					:options="membershipOptions"
				/>
				<FormFilterOptions
					v-model="filters.status"
					label="Status"
					type="radio"
					name="people-status-filter"
					:options="statusOptions"
				/>
			</FormFilterPanel>
		</template>
		<UiDataTable
			v-model:page="pagination.page"
			v-model:page-size="pagination.pageSize"
			title="People"
			helper-text="ข้อมูลบุคคลทางการเมืองทั้งหมด"
			:rows="data?.people"
			:total-count="data?.totalCount"
			:loading="status === 'pending'"
			:initial-search-value="search"
			@search="handleSearchChange"
		>
			<template #actions>
				<cv-button :icon="Add16" @click="() => $router.push('/people/new')">
					New Person
				</cv-button>
			</template>
			<template #headings>
				<cv-data-table-heading id="sb-title" heading="Name" class="min-w-64" />
				<cv-data-table-heading id="sb-post" heading="Post" />
				<cv-data-table-heading
					id="sb-created"
					heading="Created"
					class="min-w-32"
				/>
				<cv-data-table-heading
					id="sb-lastupdate"
					heading="Last Updated"
					class="min-w-32"
				/>
				<cv-data-table-heading id="sb-status" heading="Status" />
			</template>
			<template #row="{ row }">
				<cv-data-table-cell>
					<a
						:href="`/admin/people/${row.id}`"
						class="w-full text-inherit hover:underline"
						>{{ row.name }}</a
					>
				</cv-data-table-cell>
				<cv-data-table-cell>
					<div
						v-if="row.memberships.length > 0"
						class="flex flex-wrap gap-1 py-2"
					>
						<template
							v-for="membership in row.memberships"
							:key="membership.id"
						>
							<div
								v-if="membership.post"
								class="rounded-3xl bg-[#D0E2FF] px-2 pb-0.5 text-[#0043CE]"
							>
								{{ membership.post.label ?? '' }}
							</div>
						</template>
					</div>
					<p v-else>-</p>
				</cv-data-table-cell>
				<cv-data-table-cell>
					{{ formatDate(row.created_at) ?? '-' }}
				</cv-data-table-cell>
				<cv-data-table-cell>
					{{ formatDate(row.updated_at) ?? '-' }}
				</cv-data-table-cell>
				<cv-data-table-cell>
					<PublishStatusLabel :status="row.publish_status" />
				</cv-data-table-cell>
			</template>
		</UiDataTable>
	</UiDatasetPage>
</template>
