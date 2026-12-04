import tailwindcss from '@tailwindcss/vite';

const apiUrl = process.env.API_URL ?? 'http://localhost:3000';

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
	app: {
		baseURL: '/admin',
		head: {
			title: 'Politigraph - Civic-initiated open API for Thai political data',
			link: [
				{
					rel: 'icon',
					type: 'image/x-icon',
					href: 'https://wevis.info/wp-content/uploads/2022/01/favicon.png',
				},
			],
		},
	},
	buildDir: process.env.NUXT_BUILD_DIR,
	compatibilityDate: '2024-11-01',
	css: ['~/assets/css/main.css'],
	devServer: {
		port: 8000,
	},
	devtools: { enabled: true },
	experimental: {
		// Detail pages v-model async data into forms that mutate nested fields
		defaults: { useAsyncData: { deep: true } },
	},
	hooks: {
		// SPA - https://nuxt.com/docs/4.x/guide/concepts/rendering#deploying-a-static-client-rendered-app
		'prerender:routes'({ routes }) {
			routes.clear();
		},
	},
	modules: ['@vueuse/nuxt'],
	nitro: {
		preset: 'static',
	},
	routeRules:
		process.env.NODE_ENV !== 'production'
			? {
					'/auth/**': { proxy: `${apiUrl}/auth/**` },
					'/graphql': { proxy: `${apiUrl}/graphql` },
					'/upload-image': { proxy: `${apiUrl}/upload-image` },
					'/audit-log': { proxy: `${apiUrl}/audit-log` },
				}
			: {},
	runtimeConfig: {
		public: {
			baseUrl: 'http://localhost:8000',
		},
	},
	sourcemap: true,
	ssr: false,
	vite: {
		cacheDir: process.env.VITE_CACHE_DIR,
		plugins: [tailwindcss()],
		// Dependencies discovered late make the dev server re-optimize and full-reload open pages, which flakes e2e on a cold cache
		optimizeDeps: {
			include: [
				'@politigraph/auth > better-auth/vue',
				'@politigraph/auth > better-auth/client/plugins',
				'@politigraph/auth > @better-auth/api-key/client',
				'@carbon/icons-vue',
				'@tanstack/vue-form',
				'radash',
				'vue-pick-colors',
				'vue-advanced-cropper',
				'd3-dsv',
				'fastest-levenshtein',
			],
		},
	},
});
