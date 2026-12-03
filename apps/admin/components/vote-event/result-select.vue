<script setup lang="ts">
defineProps<{ modelValue?: string | null }>();

defineEmits<{ (e: 'update:modelValue', value: string | null): void }>();
</script>

<template>
	<div class="flex flex-row items-center gap-3">
		<cv-select
			label="Vote Result"
			:helper-text="modelValue ? undefined : 'ยังไม่ได้เลือก'"
			:model-value="modelValue ?? ''"
			@update:model-value="
				(value: string) => $emit('update:modelValue', value || null)
			"
		>
			<cv-select-option value="" />
			<cv-select-option value="ผ่าน">ผ่าน</cv-select-option>
			<cv-select-option value="ไม่ผ่าน">ไม่ผ่าน</cv-select-option>
		</cv-select>
		<UiStatusIcon v-if="!modelValue" kind="warning" class="mt-1" />
	</div>
</template>
