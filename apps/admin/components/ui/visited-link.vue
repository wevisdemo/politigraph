<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core';

const props = defineProps<{ href: string }>();

const VISITED_DURATION_MS = 24 * 60 * 60 * 1000;

const visitedAt = useLocalStorage<Record<string, number>>('visited-links', {});

const isWithinDuration = (time: number, now: number) =>
	now - time < VISITED_DURATION_MS;

const isVisited = () =>
	props.href in visitedAt.value &&
	isWithinDuration(visitedAt.value[props.href], Date.now());

const markVisited = () => {
	const now = Date.now();

	visitedAt.value = {
		...Object.fromEntries(
			Object.entries(visitedAt.value).filter(([, time]) =>
				isWithinDuration(time, now),
			),
		),
		[props.href]: now,
	};
};
</script>

<template>
	<a
		:href
		class="w-full hover:underline"
		:class="isVisited() ? 'text-[#A8A8A8]' : 'text-inherit'"
		@click="markVisited"
		@auxclick.middle="markVisited"
	>
		<slot />
	</a>
</template>
