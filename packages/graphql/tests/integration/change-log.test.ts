import { beforeAll, expect, test } from 'bun:test';
import { lookupLabels, type LabelPart } from '../../support/change-log';
import { cleanDatabase, driver } from './helpers';

beforeAll(async () => {
	await cleanDatabase();
	await driver.executeQuery(`
		CREATE (o:Organization {id: 'o1', name: 'Org'})
		CREATE (p:Person {id: 'p1', firstname: 'Somchai', lastname: 'Jaidee'})
		CREATE (s:Post {id: 's1', role: 'Leader'})-[:IN]->(o)
		CREATE (p)-[:HELD]->(:Membership {id: 'm1'})-[:AS]->(s)
		CREATE (:Vote {id: 'v1'})-[:VOTED_IN]->(:VoteEvent {id: 'e1', title: 'Motion'})
		CREATE (b:Bill {id: 'b1', title: 'Act'})
		CREATE (:BillMergeEvent {id: 'be1'})-[:IN]->(b)
		CREATE (p)-[:HAVE]->(:Link {id: 'l1'})
		CREATE (o)-[:KNOWN_AS]->(:AlternateName {id: 'a1', name: 'Alt'})
	`);
});

test('lookupLabels builds each type label from its related nodes, and skips missing nodes', async () => {
	const labels = await lookupLabels(
		async (cypher, ids) =>
			(await driver.executeQuery(cypher, { ids })).records.map(
				(record) => record.toObject() as { id: string; label: LabelPart[] },
			),
		new Map(
			Object.entries({
				Person: ['p1', 'gone'],
				Post: ['s1'],
				Membership: ['m1'],
				Vote: ['v1'],
				BillMergeEvent: ['be1'],
				Link: ['l1'],
				AlternateName: ['a1'],
			}).map(([type, ids]) => [type, new Set(ids)]),
		),
	);

	const person = { type: 'Person', id: 'p1', name: 'Somchai Jaidee' };
	const org = { type: 'Organization', id: 'o1', name: 'Org' };
	const post = { type: 'Post', id: 's1', name: 'Leader' };

	expect(Object.fromEntries(labels)).toEqual({
		'Person:p1': [person],
		'Post:s1': [post, org],
		'Membership:m1': [person, post, org],
		'Vote:v1': [{ type: 'VoteEvent', id: 'e1', name: 'Motion' }],
		'BillMergeEvent:be1': [{ type: 'Bill', id: 'b1', name: 'Act' }],
		'Link:l1': [person],
		'AlternateName:a1': [org, { type: 'AlternateName', id: 'a1', name: 'Alt' }],
	});
});
