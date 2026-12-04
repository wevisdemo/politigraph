<script setup lang="ts">
import type { LabelPart } from '@politigraph/graphql/change-log';

defineProps<{
	label: LabelPart[];
}>();

const PAGE_PATHS: Record<string, string> = {
	Person: 'people',
	Organization: 'organizations',
	Bill: 'bills',
	VoteEvent: 'vote-events',
};

const linkOf = ({ type, id }: LabelPart) =>
	type && id && PAGE_PATHS[type] ? `/${PAGE_PATHS[type]}/${id}` : undefined;
</script>

<template>
	<span class="flex flex-wrap items-center gap-x-6 gap-y-1">
		<template v-for="part in label" :key="part.id ?? part.name">
			<NuxtLink
				v-if="linkOf(part)"
				:to="linkOf(part)"
				class="text-[#0f62fe] hover:underline"
			>
				{{ part.name }}
			</NuxtLink>
			<span v-else>{{ part.name }}</span>
		</template>
	</span>
</template>
