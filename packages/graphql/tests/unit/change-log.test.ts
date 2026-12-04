import { describe, expect, test } from 'bun:test';
import { buildSchema } from 'graphql';
import {
	buildChangeLog,
	parseAuditRow,
	type AuditRow,
	type LabelPart,
} from '../../support/change-log';

const schema = buildSchema(
	await Bun.file(`${import.meta.dir}/../../genql/schema.graphql`).text(),
);

const at = (minute: number) => new Date(Date.UTC(2026, 11, 4, 8, minute));

const row = (
	id: number,
	changes: unknown[],
	{
		nodeIds = [],
		errors = null,
	}: { nodeIds?: string[]; errors?: unknown } = {},
): AuditRow => ({ id, createdAt: at(id), changes, nodeIds, errors });

const byId = (id: string) => ({ where: { node: { id: { eq: id } } } });

describe('parseAuditRow', () => {
	test('splits an update into the parent, connected and updated nodes, and keeps nested deletes on the parent', () => {
		const { changes, pending } = parseAuditRow(
			schema,
			row(1, [
				{
					field: 'updatePeople',
					args: {
						where: { id: { eq: 'p1' } },
						update: {
							firstname: { set: 'A' },
							votes: [{ connect: [byId('v1')], disconnect: [byId('v2')] }],
							links: [
								{ update: { ...byId('l1'), node: { note: { set: 'x' } } } },
							],
							memberships: [{ delete: [byId('m1')] }],
						},
					},
				},
				{ field: 'deletePosts', args: { where: { id: { in: ['s1', 's2'] } } } },
				{ field: 'createPeople', args: { input: [{ firstname: 'B' }] } },
			]),
		);

		expect(
			changes.map(({ type, id, action, properties }) => [
				type,
				id,
				action,
				properties,
			]),
		).toEqual([
			['Vote', 'v1', 'edited', ['voter']],
			['Vote', 'v2', 'edited', ['voter']],
			['Link', 'l1', 'edited', ['note']],
			['Person', 'p1', 'edited', ['firstname', 'memberships']],
			['Post', 's1', 'removed', []],
			['Post', 's2', 'removed', []],
		]);
		expect(pending).toMatchObject([{ type: 'Person', action: 'added' }]);
	});

	test('skips failed root fields, and the whole row when an error names none of its fields', () => {
		const changes = [
			{ field: 'deletePeople', args: { where: { id: { eq: 'p1' } } } },
			{ field: 'deleteBills', args: { where: { id: { eq: 'b1' } } } },
		];

		expect(
			parseAuditRow(
				schema,
				row(1, changes, { errors: [{ message: 'x', path: ['deleteBills'] }] }),
			).changes.map(({ id }) => id),
		).toEqual(['p1']);
		for (const error of [{ message: 'x' }, { message: 'x', path: ['alias'] }]) {
			expect(
				parseAuditRow(schema, row(1, changes, { errors: [error] })),
			).toEqual({ changes: [], pending: [] });
		}
	});
});

test('buildChangeLog resolves created ids, groups votes by vote event and moves links to their owner', async () => {
	const labels: Record<string, Record<string, LabelPart[]>> = {
		Person: {
			p1: [{ type: 'Person', id: 'p1', name: 'Somchai' }],
			p2: [{ type: 'Person', id: 'p2', name: 'Anong' }],
		},
		Vote: {
			v1: [{ type: 'VoteEvent', id: 'e1', name: 'Event' }],
			v2: [{ type: 'VoteEvent', id: 'e1', name: 'Event' }],
		},
		Link: { l1: [{ type: 'Person', id: 'p2' }] as LabelPart[] },
	};
	const queried: string[] = [];

	const groups = await buildChangeLog(
		schema,
		[
			row(0, [{ field: 'createBills', args: { input: [{}] } }], {
				nodeIds: ['b1'],
			}),
			row(1, [{ field: 'createPeople', args: { input: [{}] } }], {
				nodeIds: ['p1', 'l9'],
			}),
			row(2, [
				{
					field: 'updateVotes',
					args: {
						where: { id: { in: ['v1', 'v2'] } },
						update: { option: { set: 'x' } },
					},
				},
			]),
			row(3, [
				{
					field: 'updateLinks',
					args: { where: { id: { eq: 'l1' } }, update: { url: { set: 'u' } } },
				},
			]),
			row(4, [{ field: 'deleteBills', args: { where: { id: { eq: 'b1' } } } }]),
			row(5, [
				{
					field: 'updateBills',
					args: {
						where: { id: { eq: 'b2' } },
						update: { title: { set: 't' } },
					},
				},
			]),
		],
		async (cypher, ids) => {
			const type = cypher.match(/MATCH \(n:`(\w+)`\)/)![1]!;
			queried.push(`${type}:${ids.join(',')}`);
			return ids.flatMap((id) => {
				const label = labels[type]?.[id];
				return label ? [{ id, label }] : [];
			});
		},
	);

	expect(queried.sort()).toEqual([
		'Bill:b1,b2',
		'Link:l1',
		'Person:p1,l9',
		'Person:p2',
		'Vote:v1,v2',
	]);
	expect(groups).toEqual([
		{
			type: 'Vote',
			count: 2,
			entries: [
				{
					id: 'e1',
					label: labels.Vote!.v1!,
					count: 2,
					latestAt: at(2).toISOString(),
					actions: [],
				},
			],
		},
		{
			type: 'Person',
			count: 2,
			entries: [
				expect.objectContaining({
					id: 'p2',
					actions: [
						{
							at: at(3).toISOString(),
							action: 'edited',
							properties: ['links'],
						},
					],
				}),
				expect.objectContaining({
					id: 'p1',
					actions: [
						{ at: at(1).toISOString(), action: 'added', properties: [] },
					],
				}),
			],
		},
		{
			type: 'Bill',
			count: 2,
			entries: [
				expect.objectContaining({
					label: [{ name: 'b1' }],
					actions: [
						{ at: at(4).toISOString(), action: 'removed', properties: [] },
						{ at: at(0).toISOString(), action: 'added', properties: [] },
					],
				}),
				expect.objectContaining({
					label: [{ name: 'b2' }],
					actions: [
						{ at: null, action: 'removed', properties: [] },
						{
							at: at(5).toISOString(),
							action: 'edited',
							properties: ['title'],
						},
					],
				}),
			],
		},
	]);
});
