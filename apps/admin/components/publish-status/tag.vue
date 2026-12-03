<script setup lang="ts">
import type { PublishStatus } from '@politigraph/graphql/genql';

const props = defineProps<{
	status?: PublishStatus;
}>();

const variation = computed(() => {
	switch (props.status) {
		case 'PUBLISHED':
			return {
				label: 'Published',
				background: 'bg-success-bg',
				dot: 'bg-success',
			};
		case 'UNPUBLISHED':
			return {
				label: 'Unpublished',
				background: 'bg-[#e5e0df]',
				dot: 'bg-black',
			};
		case 'ERROR':
			return { label: 'Error', background: 'bg-error-bg', dot: 'bg-error' };
		default:
			return { label: '', background: '', dot: '' };
	}
});
</script>

<template>
	<div
		class="flex w-fit flex-row items-center gap-2 rounded-full border p-2"
		:class="variation.background"
	>
		<div class="size-4 rounded-full" :class="variation.dot" />
		<div class="text-[12px] capitalize">
			{{ variation.label }}
		</div>
	</div>
</template>
