<script setup lang="ts">
import type { PublishStatus } from '@politigraph/graphql/genql';

defineProps<{
	status: PublishStatus;
}>();
</script>

<template>
	<span :class="publishStatusTextClass[status]">
		{{ status }}
	</span>
</template>
