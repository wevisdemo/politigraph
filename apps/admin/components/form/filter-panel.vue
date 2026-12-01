<script setup lang="ts">
defineEmits<{ reset: [] }>();
</script>

<template>
	<div class="flex flex-col gap-4">
		<div class="pb-4">
			<button
				class="text-[#0F62FE] hover:cursor-pointer"
				@click="$emit('reset')"
			>
				Reset Filters
			</button>
		</div>
		<slot />
	</div>
</template>
