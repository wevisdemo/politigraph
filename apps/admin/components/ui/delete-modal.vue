<script lang="ts" setup>
withDefaults(
	defineProps<{
		visible: boolean;
		title: string;
		name?: string | null;
		loadingText?: string;
		deleting?: boolean;
		confirmLabel?: string;
	}>(),
	{ name: undefined, loadingText: undefined, confirmLabel: 'Delete' },
);

const emit = defineEmits<{
	confirm: [];
	cancel: [];
}>();
</script>

<template>
	<cv-modal
		class="delete-modal"
		:visible="visible"
		kind="danger"
		size="sm"
		:primary-button-disabled="!!loadingText || deleting"
		auto-hide-off
		@primary-click="emit('confirm')"
		@secondary-click="emit('cancel')"
		@modal-hide-request="emit('cancel')"
	>
		<template #title>{{ title }}</template>

		<template #content>
			<cv-inline-loading
				v-if="loadingText"
				state="loading"
				:loading-text="loadingText"
			/>
			<div v-else class="flex flex-col gap-4">
				<p v-if="name !== undefined" class="p-0">
					This will permanently delete "{{ name }}".
				</p>
				<slot />
				<p class="p-0 font-bold">This action cannot be undone.</p>
			</div>
		</template>

		<template #secondary-button>Cancel</template>
		<template #primary-button>{{
			deleting ? 'Deleting...' : confirmLabel
		}}</template>
	</cv-modal>
</template>

<style>
.delete-modal .bx--modal-content {
	overflow: hidden;
}
</style>
