<script setup lang="ts" generic="T extends { id: string }">
defineOptions({ inheritAttrs: false });

defineProps<{
	title: string;
	helperText?: string;
	rows?: T[] | null;
	totalCount?: number | null;
	loading?: boolean;
}>();

defineSlots<{
	actions?: () => unknown;
	headings: () => unknown;
	row: (props: { row: T; index: number }) => unknown;
}>();

const page = defineModel<number>('page', { required: true });
const pageSize = defineModel<number>('pageSize', { required: true });
</script>

<template>
	<cv-data-table-skeleton v-if="!rows" :title :helper-text />
	<div v-else>
		<cv-data-table :title :helper-text v-bind="$attrs">
			<template v-if="$slots.actions" #actions>
				<slot name="actions" />
			</template>
			<template #headings>
				<slot name="headings" />
			</template>
			<template v-if="loading" #data>
				<tr v-for="i in rows.length || 1" :key="i">
					<td colspan="100">
						<cv-skeleton-text />
					</td>
				</tr>
			</template>
			<template v-else #data>
				<cv-data-table-row
					v-for="(row, index) in rows"
					:id="row.id"
					:key="row.id"
					:value="row.id"
				>
					<slot name="row" :row :index />
				</cv-data-table-row>
				<UiTableEmptyState v-if="rows.length === 0" :colspan="100" />
			</template>
		</cv-data-table>
		<cv-pagination
			v-model:page="page"
			v-model:page-size="pageSize"
			:number-of-items="totalCount ?? rows.length"
		/>
	</div>
</template>

<style scoped>
:deep(.bx--table-toolbar) {
	background-color: white;
}
</style>
