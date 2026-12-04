<script setup lang="ts">
const props = defineProps<{
	at: string;
}>();

const date = computed(() => new Date(props.at));
</script>

<template>
	<time :datetime="at" class="flex gap-2 text-xs text-neutral-400">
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
