<script setup lang="ts">
import { Close16 } from '@carbon/icons-vue';

const props = withDefaults(
	defineProps<{
		modelValue?: Date | string | null;
		label?: string;
		placeholder?: string;
		clearable?: boolean;
		disabled?: boolean;
	}>(),
	{ modelValue: null, label: '', placeholder: undefined },
);

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>();

// cv-date-picker emits its initial value on mount, which must not count as an edit
const handleUpdate = (value: string) => {
	if ((value || null) !== props.modelValue)
		emit('update:modelValue', value || null);
};

const handleInputChange = (event: Event) => {
	if (!(event.target as HTMLInputElement).value)
		emit('update:modelValue', null);
};
</script>

<template>
	<div class="relative">
		<cv-date-picker
			kind="single"
			:date-label="label"
			:placeholder="placeholder"
			:model-value="modelValue ?? ''"
			:cal-options="{ dateFormat: 'Y-m-d' }"
			:disabled="disabled"
			@update:model-value="handleUpdate"
			@change="handleInputChange"
		/>
		<button
			v-if="clearable && modelValue && !disabled"
			type="button"
			class="absolute bottom-3 right-10 flex size-4 cursor-pointer"
			@click="emit('update:modelValue', null)"
		>
			<Close16 />
		</button>
	</div>
</template>
