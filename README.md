# Politigraph

A civic-initiated open API for Thai political data. For data and API usage, visit the [documentations](https://politigraph.wevis.info).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/docs/src/assets/banner-white.png">
  <img alt="Politigraph" src="apps/docs/src/assets/banner-black.png">
</picture>

> [!WARNING]
> We are not responsible for any misinformation or consequence of any usage on our data. These open data are collected, transformed, validated, and published by us, a civil society, to push the open API standard in Thailand. We are not the official government institution who originally own and responsible in publishing these data. Please send us any feedback or suggestion via team@wevis.info or create an issue on GitHub.

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->

## Contents

- [The Monorepo](#the-monorepo)
- [Routes and Deployment](#routes-and-deployment)
- [Set Up Local Development](#set-up-local-development)
  - [Environment Variables](#environment-variables)
  - [Start Neo4j and Postgres Containers](#start-neo4j-and-postgres-containers)
  - [Start apps' development server](#start-apps-development-server)
  - [Create user account (for admin access)](#create-user-account-for-admin-access)
- [Testing](#testing)
  - [Running tests](#running-tests)
  - [Test infrastructure](#test-infrastructure)
- [References](#references)
  - [GraphQL API authentication](#graphql-api-authentication)
  - [Dump production database to local](#dump-production-database-to-local)
  - [Maintenance mode for database migration](#maintenance-mode-for-database-migration)
  - [Usage analytics and logs](#usage-analytics-and-logs)
  - [Debugging Neo4j heap](#debugging-neo4j-heap)
- [License](#license)

<!-- END doctoc -->

## The Monorepo

Managed with [Turborepo](https://turborepo.com/)

- **/apps** : Application repository
  - **/admin** : Admin dashboard for managing Politigraph data to be built as SPA
  - **/api** : Backend API for GraphQL, authentication, MCP, and image upload
  - **/docs** : Landing page and documentations to be built as static website
- **/packages** : Shared packages between app
  - **/auth** : Authentication and related database management
  - **/config** : Centralized environment variable validation
  - **/graphql** : Schemas and custom resolvers implementation
- **/servers** : Deployment configurations of the app and database servers
- **/scripts** : Utility scripts, e.g. [k6](https://k6.io/) load testing

## Routes and Deployment

Main routes of the final application:

- `/` A landing page and documentation for public
- `/admin` Admin panel for managing politigraph data (required an account)
- `/graphql` GraphQL endpoint and playground for querying and updating data.
- `/playground` Redirects a shared query to the GraphQL playground
- `/mcp` MCP server for AI agents
- `/auth` Authentication API
- `/assets` Uploaded and static files, served by nginx
- `/observe` OpenObserve dashboard for usage analytics and logs (required an account)

https://politigraph.wevis.info is deployed through GitHub Actions on pushes to `main`, after the tests pass. The deployment also applies the database migrations. See [the workflow](.github/workflows/app.yml) for the paths that don't trigger it.

## Set Up Local Development

Following these steps will help you set up Politigraph on your local development environment.

### Environment Variables

Add required environment variables to the root `.env`. See `.env.example` at the project root for the full list. Make sure `POSTGRES_PASSWORD` matches the password embedded in `DATABASE_URL`.

`@politigraph/config` loads env files in order:

1. `.env` — baseline
2. `.env.{NODE_ENV}` — overrides (e.g. `.env.production`)

All files are optional. `NODE_ENV` defaults to `development`.

### Start Neo4j and Postgres Containers

Using Docker Compose

```bash
docker compose up -d
```

Neo4j will be running at `neo4j://localhost:7687` with web UI at `http://localhost:7474` and the data is stored in `.neo4j` folder in your project root.

Postgres will be running at `localhost:5432` and the data will be stored in docker volume.

### Start apps' development server

Requires [Bun](https://bun.com/)

```sh
bun i	# Install dependencies for the first time
bun run dev
```

Dependency packages will be built, database migrations applied, and every apps will run in dev mode in parallel. Following the console to see which app running on which port.

### Create user account (for admin access)

Create the `admin@wevis.info` admin account with:

```sh
bun turbo seed
```

It uses `SEED_ADMIN_PASSWORD` as the password, or prints a generated one when unset.

Outside production, you can also create a non-admin account by making a POST request to `/auth/sign-up/email` of API URL with header `Origin: http://localhost:3000` and the following body:

```json
{
	"name": "*****",
	"email": "*****",
	"password": "*****"
}
```

## Testing

The project has three test levels:

- **Unit tests** — test individual functions and composables
- **Integration tests** — test API routes and GraphQL resolvers with real databases
- **E2E tests** — test full user flows in the admin panel using Playwright

### Running tests

Before running integration or E2E tests:

1. Copy `.env.test.example` to `.env.test`, so the tests use the test databases instead of your development ones
2. For E2E tests, set `SEED_ADMIN_PASSWORD` in `.env` and install the browser with `bun playwright install --with-deps chromium` in `apps/admin`. On NixOS, run the tests inside `nix develop` instead

```bash
bun run test             # All tests
bun run test:unit        # Unit tests only
bun run test:integration # Integration tests
bun run test:e2e         # E2E tests
```

### Test infrastructure

`compose.test.yml` provides isolated test databases:

- **Neo4j** on port `7688` (avoids conflict with dev Neo4j on 7687)
- **Postgres** on port `5433` (avoids conflict with dev Postgres on 5432)

`test:integration` and `test:e2e` recreate these containers, migrate them (E2E also seeds), and remove them after the run. To keep them up while debugging, use `bun run test:db:up` and `bun run test:db:down`.

## References

### GraphQL API authentication

GraphQL required user account for **write** permission. To make an update to GraphQL outside the Politigraph website, you need to create an API key by logging in into the Admin Panel (/admin) > Profile Menu > API Keys. Then add `x-api-key: KEY_VALUE` to the header when making a request.

### Dump production database to local

To make local neo4j have up-to-dated data, we have a script to use rsync to download production database while local neo4j docker service is not running. It requires an SSH host named `politigraphdb` pointing to the database server:

```shell
bun run db:pull
```

### Maintenance mode for database migration

To stop the API and MCP from querying or mutating data during a migration, stop the API container on the app server:

```shell
docker compose stop elysia
# run the migration
docker compose up -d elysia
```

While the container is down, nginx answers every API route (`/graphql`, `/mcp`, `/auth`, etc.) with `503` and a GraphQL-style error body. The docs and admin static pages are still served. Don't push to `main` during the migration, as the deployment will start the container again.

### Usage analytics and logs

The app server ships container logs to a self-hosted [OpenObserve](https://openobserve.ai) at `/observe`:

```
elysia, nginx (stdout) → Vector (servers/app/vector) → OpenObserve (servers/app/compose.yml)
```

Vector routes lines into three streams:

- **`api_usage`**: one event per GraphQL operation (`fields` and `deprecated` as `Type.field`, `source`, `client`, duration, errors) and per MCP connect, tool call, and resource read, written by `apps/api/src/plugins/usage.ts`. Query text, variables, and responses are never logged
- **`nginx`**: JSON access log, without static asset hits under 400
- **`elysia`**: everything else the API prints, e.g. startup, crashes, and errors

For GraphQL, `client` is the `Origin` host for browsers, or the `apollographql-client-name` header for server-side consumers, otherwise `direct`. For MCP, it is the MCP client name, falling back to the user agent. The same events, without field details and excluding GraphQL operations run through MCP, are also sent to Plausible. To comply with PDPA, no raw IP or email is stored

Operation notes:

- `OPENOBSERVE_USER` and `OPENOBSERVE_PASSWORD` must be set on the app server, compose refuses to start without them
- Field names are lowercased on ingestion, and array fields are stored as strings, so unnest them with `unnest(cast_to_arr(fields))` in SQL

### Debugging Neo4j heap

The heap is a fixed block reserved at startup, so `free` and `docker stats` look the same whether it is empty or full. When Neo4j pins the CPU without a traffic spike, find the host PID of the `java` process and check its threads on the DB server:

```shell
docker top neo4j
top -H -p <host_java_pid>
```

Busy `GC Thread` threads mean the heap is full. Find the Java PID inside the container (the last number of `NSpid`), then inspect the heap as the `neo4j` user (uid 7474):

```shell
grep NSpid /proc/<host_java_pid>/status
docker exec -u 7474 neo4j jcmd <pid> GC.heap_info
docker exec -u 7474 neo4j jcmd <pid> GC.class_histogram | head -30
```

Classes from `org.neo4j.cypher.internal` (`InputPosition`, `Prettifier`, AST nodes) at the top mean the query plan cache filled the heap. `CALL db.clearQueryCaches()` frees it without a restart, and `server.memory.query_cache.per_db_cache_num_entries` in `servers/db/compose.yml` caps it.

## License

Regarding the data, the team intends to open it as Open Data under the [Attribution-NonCommercial 4.0 International](https://creativecommons.org/licenses/by-nc/4.0/) terms. This means you can use, modify, and build upon the data, but it cannot be used for commercial purposes or to seek profit from the work, and credit must be given to WeVis.

Regarding the source code, the team intends to develop every project as Open Source under the [Attribution-NonCommercial-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-nc-sa/4.0/) terms. This means you can use, modify, and build upon the work, but it cannot be used for commercial purposes or to seek profit from the work. You must provide notice and credit to the work's owner, and the resulting work must be under the same Creative Commons license conditions as the original. WeVis Ltd. and Punch Up Ltd. are joint licensors.
