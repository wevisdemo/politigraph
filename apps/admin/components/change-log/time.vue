<script setup lang="ts">
const props = defineProps<{
	at: string | null;
}>();

const date = computed(() => new Date(props.at ?? 0));
</script>

<template>
	<span v-if="!at" class="text-xs text-neutral-400">Unknown</span>
	<time v-else :datetime="at" class="flex gap-2 text-xs text-neutral-400">
		<span>
			{{
				date.toLocaleDateString('th-TH', {
					day: 'numeric',
					month: 'short',
					year: '2-digit',
				})
			}}
		</span>
		<span>
			{{
				date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
			}}
		</span>
	</time>
</template>
