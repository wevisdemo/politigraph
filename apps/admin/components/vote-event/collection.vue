<script setup lang="ts">
import { Edit16 } from '@carbon/icons-vue';
import type { Organization, Person, Vote } from '@politigraph/graphql/genql';

const props = defineProps<{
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

const {
	offset: firstRowIndexOfPage,
	numberOfPage,
	paginationData,
	handlePageChange,
	handlePageSizeChange,
} = usePaginationQuery({
	defaultPageSize: 10,
	totalCount: () => props.votes?.length,
});

const router = useRouter();
</script>

<template>
	<div class="bg-white">
		<cv-data-table-skeleton
			v-if="!votes"
			class="bg-white"
			title="Votes"
			helper-text="การลงมติรายคน"
		/>
		<template v-else>
			<cv-data-table title="Votes" helper-text="การลงมติรายคน">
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
				<template #data>
					<cv-data-table-row
						v-for="(row, i) in votes.slice(
							firstRowIndexOfPage,
							firstRowIndexOfPage + paginationData.pageSize,
						)"
						:id="row.id"
						:key="row.id"
						:value="row.id"
					>
						<cv-data-table-cell>
							{{ firstRowIndexOfPage + i + 1 }}
						</cv-data-table-cell>
						<cv-data-table-cell>
							{{ row.voter?.name || row.voter_name_raw }}
						</cv-data-table-cell>
						<cv-data-table-cell>{{
							row.voter_affiliation?.name || row.voter_affiliation_raw
						}}</cv-data-table-cell>
						<cv-data-table-cell>{{ row.option }}</cv-data-table-cell>
					</cv-data-table-row>
				</template>
			</cv-data-table>
			<UiPagination
				:page="paginationData.page"
				:page-size="paginationData.pageSize"
				:total-count="votes.length"
				:number-of-page="numberOfPage"
				@on-page-change="handlePageChange"
				@on-page-size-change="handlePageSizeChange"
			/>
		</template>
	</div>
</template>
