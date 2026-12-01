<script setup lang="ts">
defineProps<{
	breadcrumbs: { label?: string | null; href?: string }[];
	title?: string;
}>();
</script>

<template>
	<cv-breadcrumb no-trailing-slash>
		<cv-breadcrumb-item><a href="/admin">Datasets</a></cv-breadcrumb-item>
		<cv-breadcrumb-item v-for="({ label, href }, i) in breadcrumbs" :key="i">
			<component
				:is="href ? 'a' : 'span'"
				:href
				class="max-w-sm overflow-hidden text-ellipsis whitespace-nowrap"
				>{{ label }}</component
			>
		</cv-breadcrumb-item>
	</cv-breadcrumb>

	<slot name="header">
		<h1 class="mb-8 mt-4 font-normal">{{ title }}</h1>
	</slot>

	<div
		v-if="$slots.sidebar"
		class="flex flex-col items-start gap-6 md:flex-row"
	>
		<div
			class="sticky top-16 -mr-4 max-h-[calc(100dvh-5rem)] w-64 shrink-0 overflow-y-auto pr-4"
		>
			<slot name="sidebar" />
		</div>
		<div class="w-full min-w-0 overflow-x-auto">
			<slot />
		</div>
	</div>
	<slot v-else />
</template>
