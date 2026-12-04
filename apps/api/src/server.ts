import { ApolloArmor } from '@escape.tech/graphql-armor';
import { auth } from '@politigraph/auth/auth';
import { serverConfig } from '@politigraph/config/server';
import { assertNoPendingMigrations } from '@politigraph/graphql/migrate';
import { initNeo4jGraphql } from '@politigraph/graphql/neo4j-graphql';
import { Elysia, type Context } from 'elysia';
import { MAX_QUERY_TOKENS } from './constants/graphql';
import { auditLogPlugin } from './plugins/audit-log';
import { hideUnpublishedPlugin } from './plugins/hide-unpublished';
import { usagePlugin } from './plugins/usage';
import { changeLog } from './routes/change-log';
import { apollo } from './routes/graphql';
import { mcp } from './routes/mcp';
import { playground } from './routes/playground';
import { upload } from './routes/upload-image';
import { getJwtToken } from './utils/auth';
import { trackEvent } from './utils/plausible';

const port = serverConfig.port;
const origin = `http://127.0.0.1:${port}`;

const neo4jGraphql = initNeo4jGraphql(`${origin}/auth/jwks`);
const schema = await neo4jGraphql.getSchema();
await neo4jGraphql.checkNeo4jCompat();
await assertNoPendingMigrations();
await neo4jGraphql.assertIndexesAndConstraints();

const armor = new ApolloArmor({
	blockFieldSuggestion: {
		enabled: false,
	},
	costLimit: {
		enabled: false,
	},
	maxTokens: {
		n: MAX_QUERY_TOKENS,
	},
	// Docs explore center node queries use up to 91 aliases (Organization)
	maxAliases: {
		n: 120,
	},
	maxDepth: {
		n: 10,
	},
});

const { plugins: armorPlugins, ...armorProtection } = armor.protect();

const app = new Elysia()
	.use(
		apollo({
			schema,
			...armorProtection,
			plugins: [
				...armorPlugins,
				hideUnpublishedPlugin,
				usagePlugin,
				auditLogPlugin,
			],
			allowBatchedHttpRequests: true,
			maxBatching: 5,
			introspection: true,
			context: async ({ request: { headers } }) =>
				(await getJwtToken(headers, origin)) ?? {},
			onLandingPageRequested: ({ request: { headers } }: Context) =>
				trackEvent({
					name: 'pageview',
					path: '/graphql',
					userAgent: headers.get('user-agent') ?? '',
					clientIp: headers.get('x-real-ip') ?? undefined,
				}),
		}),
	)
	.use(playground)
	.use(mcp(origin))
	.use(upload(origin))
	.use(changeLog(schema))
	.all('/auth/*', (ctx) => auth.handler(ctx.request));

if (!serverConfig.isProduction) {
	app.use((await import('@elysiajs/cors')).cors());
}

app.listen(port);

console.log(`🦊 Elysia is running at http://localhost:${port}`);
