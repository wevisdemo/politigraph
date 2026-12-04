import { auth } from '@politigraph/auth/auth';
import { db } from '@politigraph/auth/db';
import { auditLogs } from '@politigraph/auth/schema/audit';
import {
	buildChangeLog,
	type LabelPart,
} from '@politigraph/graphql/change-log';
import { driver } from '@politigraph/graphql/driver';
import { and, desc, gte, inArray, lt } from 'drizzle-orm';
import { Elysia, t } from 'elysia';
import type { GraphQLSchema } from 'graphql';

const runLabelQuery = async (cypher: string, ids: string[]) =>
	(await driver.executeQuery(cypher, { ids }, { routing: 'READ' })).records.map(
		(record) => record.toObject() as { id: string; label: LabelPart[] },
	);

export const changeLog = (schema: GraphQLSchema) =>
	new Elysia().get(
		'/audit-log',
		async ({ query: { from, to, userIds } }) => {
			const rows = await db
				.select({
					id: auditLogs.id,
					createdAt: auditLogs.createdAt,
					changes: auditLogs.changes,
					nodeIds: auditLogs.nodeIds,
					errors: auditLogs.errors,
				})
				.from(auditLogs)
				.where(
					and(
						gte(auditLogs.createdAt, new Date(from)),
						lt(auditLogs.createdAt, new Date(to)),
						inArray(auditLogs.userId, userIds.split(',')),
					),
				)
				.orderBy(desc(auditLogs.createdAt));

			return buildChangeLog(schema, rows, runLabelQuery);
		},
		{
			query: t.Object({
				from: t.String({ format: 'date-time' }),
				to: t.String({ format: 'date-time' }),
				userIds: t.String({ minLength: 1 }),
			}),
			beforeHandle: async ({ request, status }) => {
				const session = await auth.api.getSession({
					headers: request.headers,
				});
				if (session?.user.role !== 'admin') {
					return status(session ? 'Forbidden' : 'Unauthorized');
				}
			},
		},
	);
