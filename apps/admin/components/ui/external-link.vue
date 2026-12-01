<script setup lang="ts">
import { ArrowUpRight16 } from '@carbon/icons-vue';

defineProps<{ href: string }>();
</script>

<template>
	<a
		:href
		target="_blank"
		rel="noopener noreferrer"
		class="inline-flex items-center gap-1"
	>
		<slot /> <ArrowUpRight16 />
	</a>
</template>
