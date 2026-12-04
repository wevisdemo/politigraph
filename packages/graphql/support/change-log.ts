import {
	getNamedType,
	isObjectType,
	type GraphQLField,
	type GraphQLSchema,
} from 'graphql';
import { idValues, isObject, isString } from './input-values';

export type ChangeAction = 'added' | 'edited' | 'removed';

export interface AuditRow {
	id: number;
	createdAt: Date;
	changes: unknown;
	nodeIds: string[];
	errors: unknown;
}

export interface LabelPart {
	type?: string;
	id?: string;
	name: string;
}

interface ChangeLogAction {
	/** null when the log doesn't say when it happened */
	at: string | null;
	action: ChangeAction;
	properties: string[];
}

interface ChangeLogEntry {
	id: string;
	label: LabelPart[];
	count: number;
	latestAt: string;
	actions: ChangeLogAction[];
}

export interface ChangeLogGroup {
	type: string;
	count: number;
	entries: ChangeLogEntry[];
}

interface NodeChange {
	type: string;
	id: string;
	rowId: number;
	at: string;
	action: ChangeAction;
	properties: string[];
}

/** A root field whose targets are only known from the ids in the response */
interface PendingChange extends Omit<NodeChange, 'id'> {
	candidateIds: string[];
}

type NodeLabels = Map<string, LabelPart[]>;

const BILL_OF = (node: string) =>
	`head([(${node})-[:HAS_MAIN_BILL]->(b:Bill) | b] + [(${node})-[:IN]->(b:Bill) | b])`;

const LABEL_NODES: Record<string, string> = {
	Vote: 'head([(n)-[:VOTED_IN]->(e:VoteEvent) | e])',
	Post: 'n, head([(n)-[:IN]->(o:Organization) | o])',
	Membership:
		'head([(m)-[:HELD]->(n) | m]), head([(n)-[:AS]->(p:Post) | p]), head([(n)-[:AS]->(:Post)-[:IN]->(o:Organization) | o])',
	AlternatePersonName: 'head([(o)-[:KNOWN_AS]->(n) | o]), n',
	AlternateName: 'head([(o)-[:KNOWN_AS]->(n) | o]), n',
	Link: 'head([(o)-[:HAVE]->(n) | o])',
	BillVoteEvent: BILL_OF('n'),
	BillMergeEvent: BILL_OF('n'),
	BillRejectEvent: BILL_OF('n'),
	BillRoyalAssentEvent: BILL_OF('n'),
	BillEnactEvent: BILL_OF('n'),
};

const asList = (value: unknown): unknown[] =>
	value === undefined || value === null ? [] : [value].flat();

const whereIds = (where: unknown): string[] =>
	isObject(where) ? idValues(where.id) : [];

const nodeKey = (type: string, id: string) => `${type}:${id}`;

const rootType = (field: GraphQLField<unknown, unknown>) => {
	const arg = field.args.find(
		({ name }) => name === 'where' || name === 'input',
	);
	return arg && getNamedType(arg.type).name.replace(/(Where|CreateInput)$/, '');
};

/**
 * Attributes a relationship update to the nodes it touches: a connected or disconnected node is edited
 * on its side of the relationship, a nested update edits that node
 * @returns the changes, or null when the parent counts as edited instead: a nested create or delete,
 * whose node can't be labelled, or an operation without target ids
 */
function relationChanges(
	schema: GraphQLSchema,
	parentType: string,
	field: string,
	value: unknown,
	base: Pick<NodeChange, 'rowId' | 'at'>,
): NodeChange[] | null {
	const parent = schema.getType(parentType);
	const target =
		isObjectType(parent) && getNamedType(parent.getFields()[field]?.type);
	const operations = asList(value).filter(isObject);
	if (
		!isObjectType(target) ||
		operations.some((operation) => operation.create || operation.delete)
	) {
		return null;
	}

	const inverseFields = Object.values(target.getFields()).filter(
		({ type }) => getNamedType(type).name === parentType,
	);
	const inverse = inverseFields.length === 1 ? inverseFields[0]!.name : field;

	const targets = operations.flatMap((operation) => [
		...['connect', 'disconnect'].flatMap((key) =>
			asList(operation[key]).map((item) => ({
				action: 'edited' as const,
				properties: [inverse],
				where: isObject(item) ? item.where : undefined,
			})),
		),
		...asList(operation.update).map((item) => ({
			action: 'edited' as const,
			properties:
				isObject(item) && isObject(item.node) ? Object.keys(item.node) : [],
			where: isObject(item) ? item.where : undefined,
		})),
	]);

	const resolved = targets.map(({ where, ...change }) => ({
		...change,
		ids: whereIds(isObject(where) ? where.node : undefined),
	}));

	return resolved.every(({ ids }) => ids.length)
		? resolved.flatMap(({ ids, action, properties }) =>
				ids.map((id) => ({
					...base,
					type: target.name,
					id,
					action,
					properties,
				})),
			)
		: null;
}

/**
 * Reads the node changes out of an audit row. Root fields that failed are skipped, and a row is skipped
 * entirely when an error doesn't name one of its fields: no path, or an aliased field
 * @returns changes with known ids, and changes whose ids must be picked from the row's response ids by type
 */
export function parseAuditRow(schema: GraphQLSchema, row: AuditRow) {
	const rowChanges = asList(row.changes).filter(isObject);
	const fieldNames = new Set(rowChanges.map(({ field }) => field));
	const failedFields = new Set(
		asList(row.errors)
			.filter(isObject)
			.map(({ path }) => (Array.isArray(path) ? path[0] : undefined)),
	);
	if ([...failedFields].some((path) => !fieldNames.has(path))) {
		return { changes: [], pending: [] };
	}

	const mutationFields = schema.getMutationType()?.getFields() ?? {};
	const base = { rowId: row.id, at: row.createdAt.toISOString() };

	const fields = rowChanges.flatMap(({ field, args }) => {
		const definition = isString(field) ? mutationFields[field] : undefined;
		const type = definition && rootType(definition);
		const action =
			isString(field) && field.match(/^(create|update|delete)/)?.[1];
		return type && action && !failedFields.has(field)
			? [{ type, action, args: isObject(args) ? args : {} }]
			: [];
	});

	const argIds = new Set(fields.flatMap(({ args }) => whereIds(args.where)));

	const parsed = fields.map(({ type, action, args }) => {
		const ids = whereIds(args.where);

		if (action === 'create') {
			return {
				changes: [],
				parent: { action: 'added' as const, properties: [] },
				type,
				ids: [],
			};
		}

		if (action === 'delete') {
			return {
				changes: [],
				parent: { action: 'removed' as const, properties: [] },
				type,
				ids,
			};
		}

		const update = isObject(args.update) ? args.update : {};
		const objectType = schema.getType(type);
		const fieldsOfType = isObjectType(objectType) ? objectType.getFields() : {};
		const relations = Object.entries(update).map(([key, value]) => ({
			key,
			changes:
				fieldsOfType[key] && isObjectType(getNamedType(fieldsOfType[key].type))
					? relationChanges(schema, type, key, value, base)
					: null,
		}));
		const properties = relations
			.filter(({ changes }) => !changes)
			.map(({ key }) => key);

		return {
			changes: relations.flatMap(({ changes }) => changes ?? []),
			parent: properties.length
				? { action: 'edited' as const, properties }
				: null,
			type,
			ids,
		};
	});

	const changes: NodeChange[] = parsed.flatMap(
		({ changes, parent, type, ids }) => [
			...changes,
			...(parent ? ids.map((id) => ({ ...base, ...parent, type, id })) : []),
		],
	);

	const knownIds = new Set([...argIds, ...changes.map(({ id }) => id)]);
	const candidateIds = row.nodeIds.filter((id) => !knownIds.has(id));

	const pending: PendingChange[] = parsed.flatMap(({ parent, type, ids }) =>
		parent && !ids.length && parent.action !== 'removed'
			? [{ ...base, ...parent, type, candidateIds }]
			: [],
	);

	return { changes, pending };
}

type RunQuery = (
	cypher: string,
	ids: string[],
) => Promise<{ id: string; label: LabelPart[] }[]>;

/**
 * Looks up the label of every node by type, one query per type
 * @returns labels keyed by `type:id`, missing for nodes that no longer exist
 */
export async function lookupLabels(
	run: RunQuery,
	idsByType: Map<string, Set<string>>,
): Promise<NodeLabels> {
	const results = await Promise.all(
		[...idsByType]
			.filter(([type, ids]) => ids.size && /^\w+$/.test(type))
			.map(async ([type, ids]) => {
				const rows = await run(
					`MATCH (n:\`${type}\`) WHERE n.id IN $ids
					RETURN n.id AS id, [x IN [${LABEL_NODES[type] ?? 'n'}] WHERE x IS NOT NULL | {
						type: head(labels(x)),
						id: x.id,
						name: coalesce(x.title, x.name, x.firstname + coalesce(' ' + x.lastname, ''), x.role, x.id)
					}] AS label`,
					[...ids],
				);
				return rows.map(({ id, label }) => [nodeKey(type, id), label] as const);
			}),
	);

	return new Map(results.flat());
}

const groupIds = (changes: { type: string; id: string }[]) =>
	changes.reduce(
		(map, { type, id }) => map.set(type, (map.get(type) ?? new Set()).add(id)),
		new Map<string, Set<string>>(),
	);

const labelText = (label: LabelPart[]) =>
	label.map(({ name }) => name).join(' ');

const latestOf = (dates: string[]) => dates.reduce((a, b) => (a > b ? a : b));

function toEntry(
	id: string,
	label: LabelPart[],
	changes: NodeChange[],
): ChangeLogEntry {
	const actions = Object.values(
		Object.groupBy(changes, ({ rowId, action }) => `${rowId}:${action}`),
	)
		.map((group) => ({
			at: group![0]!.at,
			action: group![0]!.action,
			properties: [...new Set(group!.flatMap(({ properties }) => properties))],
		}))
		.sort((a, b) => b.at.localeCompare(a.at));

	return {
		id,
		label,
		count: new Set(changes.map(({ id }) => id)).size,
		latestAt: latestOf(actions.map(({ at }) => at)),
		actions,
	};
}

/**
 * Groups node changes by type, then by node, or by vote event for votes, with the entries A-Z and the actions newest first.
 * Link changes move to their owner as an edit of `links`. A node that no longer exists and has no logged
 * removal gets one with an unknown time on top
 */
function groupChanges(
	changes: NodeChange[],
	labels: NodeLabels,
): ChangeLogGroup[] {
	const ownerOf = (change: NodeChange) =>
		change.type === 'Link'
			? labels.get(nodeKey('Link', change.id))?.[0]
			: undefined;

	const moved = changes.map((change) => {
		const owner = ownerOf(change);
		return owner?.type && owner.id
			? {
					...change,
					type: owner.type,
					id: owner.id,
					action: 'edited' as const,
					properties: ['links'],
				}
			: change;
	});

	const byType = Object.groupBy(moved, ({ type }) => type);

	return Object.entries(byType).map(([type, typeChanges]) => {
		const isVote = type === 'Vote';
		const byEntry = Object.groupBy(typeChanges!, ({ id }) =>
			isVote ? (labels.get(nodeKey(type, id))?.[0]?.id ?? '') : id,
		);

		const entries = Object.entries(byEntry).map(([entryId, entryChanges]) => {
			const found = labels.get(
				nodeKey(type, isVote ? entryChanges![0]!.id : entryId),
			);
			const label = found?.length
				? found
				: [{ name: isVote ? 'Removed votes' : entryId }];
			const entry = toEntry(entryId, label, entryChanges!);
			if (isVote) return { ...entry, actions: [] };

			return found || entry.actions.some(({ action }) => action === 'removed')
				? entry
				: {
						...entry,
						actions: [
							{ at: null, action: 'removed' as const, properties: [] },
							...entry.actions,
						],
					};
		});

		return {
			type,
			count: new Set(typeChanges!.map(({ id }) => id)).size,
			entries: entries.sort((a, b) =>
				labelText(a.label).localeCompare(labelText(b.label), 'th'),
			),
		};
	});
}

/**
 * Turns audit rows into the change log: parses each row, looks up the labels of the changed nodes
 * (and of the owners of changed links), and resolves changes known only by response ids. A response id
 * counts when its node of that type still exists, or another row changes it by id
 */
export async function buildChangeLog(
	schema: GraphQLSchema,
	rows: AuditRow[],
	run: RunQuery,
): Promise<ChangeLogGroup[]> {
	const parsed = rows.map((row) => parseAuditRow(schema, row));
	const known = parsed.flatMap(({ changes }) => changes);
	const pending = parsed.flatMap(({ pending }) => pending);

	const labels = await lookupLabels(
		run,
		groupIds([
			...known,
			...pending.flatMap(({ type, candidateIds }) =>
				candidateIds.map((id) => ({ type, id })),
			),
		]),
	);

	const knownKeys = new Set(known.map(({ type, id }) => nodeKey(type, id)));
	const changes = [
		...known,
		...pending.flatMap(({ candidateIds, ...change }) =>
			candidateIds
				.filter((id) => {
					const key = nodeKey(change.type, id);
					return labels.has(key) || knownKeys.has(key);
				})
				.map((id) => ({ ...change, id })),
		),
	];

	const owners = changes
		.flatMap((change) =>
			change.type === 'Link'
				? (labels.get(nodeKey('Link', change.id)) ?? [])
				: [],
		)
		.flatMap(({ type, id }) => (type && id ? [{ type, id }] : []))
		.filter(({ type, id }) => !labels.has(nodeKey(type, id)));

	const ownerLabels = owners.length
		? await lookupLabels(run, groupIds(owners))
		: new Map();

	return groupChanges(changes, new Map([...labels, ...ownerLabels]));
}
