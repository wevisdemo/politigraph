<script setup lang="ts">
import { Edit16 } from '@carbon/icons-vue';
import type { Organization, Person, Vote } from '@politigraph/graphql/genql';

defineProps<{
	voteEventId?: string;
	votes?: (Pick<
		Vote,
		| 'id'
		| 'vote_order'
		| 'voter_name_raw'
		| 'voter_affiliation_raw'
		| 'option'
		| 'badge_number'
	> & {
		voter: Pick<Person, 'id' | 'name'> | null;
		voter_affiliation: Pick<Organization, 'id' | 'name'> | null;
	})[];
}>();

const { pagination, offset } = useListQuery({ defaultPageSize: 10 });

const router = useRouter();
</script>

<template>
	<div class="bg-white">
		<UiDataTable
			v-model:page="pagination.page"
			v-model:page-size="pagination.pageSize"
			title="Votes"
			helper-text="การลงมติรายคน"
			:rows="votes?.slice(offset, offset + pagination.pageSize)"
			:total-count="votes?.length"
		>
			<template #actions>
				<cv-button
					kind="ghost"
					:icon="Edit16"
					@click="() => router.push(`/vote-events/${voteEventId}/votes`)"
				>
					Edit
				</cv-button>
			</template>
			<template #headings>
				<cv-data-table-heading id="sb-title" heading="#" />
				<cv-data-table-heading id="sb-politician" heading="Politician" />
				<cv-data-table-heading id="sb-party" heading="Party" />
				<cv-data-table-heading id="sb-vote" heading="Vote" />
			</template>
			<template #row="{ row, index }">
				<cv-data-table-cell>
					{{ offset + index + 1 }}
				</cv-data-table-cell>
				<cv-data-table-cell>
					{{ row.voter?.name || row.voter_name_raw }}
				</cv-data-table-cell>
				<cv-data-table-cell>{{
					row.voter_affiliation?.name || row.voter_affiliation_raw
				}}</cv-data-table-cell>
				<cv-data-table-cell>{{ row.option }}</cv-data-table-cell>
			</template>
		</UiDataTable>
	</div>
</template>
