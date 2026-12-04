<script setup lang="ts">
import type { NuxtError } from '#app';

const { error } = defineProps<{ error: NuxtError }>();

const isNotFound = error.status === 404;

useHead({
	title: `${isNotFound ? 'Not Found' : 'Error'} | Politigraph Admin`,
});
</script>

<template>
	<NuxtLayout name="admin-layout">
		<div
			class="flex flex-1 flex-col items-center justify-center gap-4 text-center"
		>
			<h1 class="text-6xl font-bold">{{ error.status }}</h1>
			<p class="text-lg text-neutral-600">
				{{
					isNotFound
						? error.statusText || 'Page not found'
						: 'Something went wrong'
				}}
			</p>
			<cv-button kind="tertiary" @click="clearError({ redirect: '/' })">
				Back to home
			</cv-button>
		</div>
	</NuxtLayout>
</template>
