<script setup lang="ts">
import type { FilterOption } from '~/components/form/filter-options.vue';

const props = defineProps<{
	statusOptions: FilterOption[];
	classificationOption: FilterOption[];
	assembliesOption: FilterOption[];
}>();

const filters = defineModel<{
	assembly: string;
	status: string;
	classification: string[];
}>('filters', { required: true });

const resetFilter = () => {
	filters.value.assembly = 'ALL';
	filters.value.status = 'ALL';
	filters.value.classification = [
		...props.classificationOption.map((c) => c.value),
	];
};
</script>

<template>
	<div class="flex flex-col gap-4">
		<div class="pb-4">
			<button class="text-[#0F62FE] hover:cursor-pointer" @click="resetFilter">
				Reset Filters
			</button>
		</div>
		<FormFilterOptions
			v-model="filters.status"
			label="Status"
			type="radio"
			name="vote-event-status-filter"
			:options="props.statusOptions"
		/>

		<FormFilterOptions
			v-model="filters.classification"
			label="Classification"
			type="multi-select"
			name="vote-event-classification-filter"
			:options="props.classificationOption"
		/>

		<FormFilterOptions
			v-model="filters.assembly"
			label="Assembly"
			type="radio"
			name="vote-event-assembly-filter"
			:options="props.assembliesOption"
		/>
	</div>
</template>
