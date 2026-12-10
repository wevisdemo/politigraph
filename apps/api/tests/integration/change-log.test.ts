import { auth } from '@politigraph/auth/auth';
import { db } from '@politigraph/auth/db';
import { auditLogs } from '@politigraph/auth/schema/audit';
import '@politigraph/config/assert-test-databases';
import { driver } from '@politigraph/graphql/driver';
import {
	afterAll,
	beforeAll,
	describe,
	expect,
	spyOn,
	test,
	type Mock,
} from 'bun:test';
import { buildSchema } from 'graphql';
import { changeLog } from '../../src/routes/change-log';

// spyOn rather than mock.module: a module mock leaks into the other test files
const getSession = spyOn(auth.api, 'getSession') as unknown as Mock<
	() => Promise<{ user: { role: string } } | null>
>;

const schema = buildSchema(
	await Bun.file(
		`${import.meta.dir}/../../../../packages/graphql/genql/schema.graphql`,
	).text(),
);
const app = changeLog(schema);

const get = (query: Record<string, string>) =>
	app.handle(
		new Request(
			`http://localhost/audit-log?${new URLSearchParams({
				from: '2026-12-01T00:00:00.000Z',
				to: '2026-12-02T00:00:00.000Z',
				userIds: 'u1',
				...query,
			})}`,
		),
	);

describe('change-log route', () => {
	afterAll(() => getSession.mockRestore());

	beforeAll(async () => {
		await db.delete(auditLogs);
		await driver.executeQuery(
			"MERGE (p:Person {id: 'cl-p1'}) SET p.firstname = 'Somchai'",
		);
		await db.insert(auditLogs).values(
			[
				{ userId: 'u1', createdAt: new Date('2026-12-01T05:00:00Z') },
				{ userId: 'u2', createdAt: new Date('2026-12-01T05:00:00Z') },
				{ userId: 'u1', createdAt: new Date('2026-12-02T05:00:00Z') },
			].map((row) => ({
				...row,
				via: 'session' as const,
				changes: [
					{
						field: 'updatePeople',
						args: {
							where: { id: { eq: 'cl-p1' } },
							update: { firstname: { set: row.userId } },
						},
					},
				],
				nodeIds: ['cl-p1'],
			})),
		);
	});

	test('rejects requests without an admin session', async () => {
		getSession.mockResolvedValueOnce(null);
		expect((await get({})).status).toBe(401);

		getSession.mockResolvedValueOnce({ user: { role: 'user' } });
		expect((await get({})).status).toBe(403);
	});

	test('returns the changes of the selected users within the period', async () => {
		getSession.mockResolvedValueOnce({ user: { role: 'admin' } });

		expect(await (await get({})).json()).toEqual([
			{
				type: 'Person',
				count: 1,
				entries: [
					{
						id: 'cl-p1',
						label: [{ type: 'Person', id: 'cl-p1', name: 'Somchai' }],
						count: 1,
						latestAt: '2026-12-01T05:00:00.000Z',
						actions: [
							{
								at: '2026-12-01T05:00:00.000Z',
								action: 'edited',
								properties: ['firstname'],
							},
						],
					},
				],
			},
		]);
	});
});
