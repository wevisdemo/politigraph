import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

// Same files as @politigraph/config; loadEnvFile never overrides, so the more specific file goes first
for (const file of [
	`../../.env.${process.env.NODE_ENV ?? 'development'}`,
	'../../.env',
]) {
	const path = fileURLToPath(new URL(file, import.meta.url));
	if (existsSync(path)) process.loadEnvFile(path);
}

export const STORAGE_STATE = fileURLToPath(
	new URL('./tests/e2e/.auth/user.json', import.meta.url),
);

// Dedicated ports so e2e can run alongside the dev servers on 3000/8000
const API_PORT = 3100;
const ADMIN_PORT = 8100;
const adminOrigin = `http://localhost:${ADMIN_PORT}`;

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	workers: process.env.CI ? 2 : 4,
	reporter: [['list'], ['html', { open: 'never' }]],
	use: {
		// Trailing slash so relative paths like goto('people') stay under /admin
		baseURL: `${adminOrigin}/admin/`,
		trace: 'retain-on-failure',
	},
	projects: [
		{
			name: 'setup',
			testMatch: /auth\.setup\.ts/,
		},
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'], storageState: STORAGE_STATE },
			dependencies: ['setup'],
			testIgnore: /change-password/,
		},
		{
			// Changing the password revokes every other session, so this must run alone after everything else
			name: 'change-password',
			testMatch: /change-password/,
			use: { ...devices['Desktop Chrome'] },
			dependencies: ['chromium'],
		},
	],
	webServer: [
		{
			command: 'bun run ../api/src/server.ts',
			port: API_PORT,
			reuseExistingServer: true,
			timeout: 30000,
			env: {
				NODE_ENV: 'test',
				PORT: `${API_PORT}`,
			},
		},
		{
			command: 'bunx --bun nuxt build && bun tests/e2e/serve-build.ts',
			port: ADMIN_PORT,
			reuseExistingServer: true,
			timeout: 120000,
			env: {
				NODE_ENV: 'production',
				NUXT_BUILD_DIR: 'node_modules/.cache/nuxt-e2e',
				NUXT_PUBLIC_BASE_URL: adminOrigin,
				API_URL: `http://localhost:${API_PORT}`,
				PORT: `${ADMIN_PORT}`,
			},
		},
	],
});
