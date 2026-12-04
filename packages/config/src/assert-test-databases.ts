import { neo4jConfig } from './neo4j';
import { databaseUrl } from './postgres';

for (const [name, url, port] of [
	['NEO4J_URI', neo4jConfig.uri, '7688'],
	['DATABASE_URL', databaseUrl, '5433'],
] as const) {
	if (new URL(url).port !== port) {
		throw new Error(
			`Refusing to run integration tests: ${name} must point at the test database on port ${port}. Copy .env.test.example to .env.test and run with NODE_ENV=test`,
		);
	}
}
