import type { Client, Link, LinkUpdateInput } from '@politigraph/graphql/genql';
import { isEqual } from 'radash';

type LinkFields = Partial<Pick<Link, 'id'>> & Pick<Link, 'note' | 'url'>;

/** Fields `U` accepts in an update. A union of inputs yields only the fields they share. */
export type UpdateFields<U> = readonly (keyof U)[];

/**
 * Builds `{ field: { set: value } }` for the keys whose current value differs from the original.
 * `null`, `undefined` and `''` count as equal.
 */
export function changedSets<T extends object, K extends keyof T>(
	original: Partial<Record<K, unknown>> | null | undefined,
	current: T,
	keys: readonly K[],
) {
	const toComparable = (value: unknown) =>
		value === '' ? null : (value ?? null);

	return Object.fromEntries(
		keys
			.filter(
				(key) =>
					!isEqual(toComparable(original?.[key]), toComparable(current[key])),
			)
			.map((key) => [key, { set: current[key] }]),
	) as { [P in K]?: { set: T[P] } };
}

export const hasChanges = (update: object) =>
	Object.values(update).some((value) => value !== undefined);

export const nodeIdsWhere = (ids: string[]) =>
	ids.length ? [{ where: { node: { id: { in: ids } } } }] : undefined;

export const relationUpdate = (connect: string[], disconnect: string[]) =>
	connect.length || disconnect.length
		? [{ connect: nodeIdsWhere(connect), disconnect: nodeIdsWhere(disconnect) }]
		: undefined;

/**
 * Splits an edited list of owned nodes into the nodes to create, delete and update, where a node without a saved id is new
 * @param original - nodes as saved
 * @param current - nodes being edited
 * @param fields - fields to create nodes with and compare for updates
 */
export function diffNodes<
	T extends { id?: string | null },
	K extends keyof T & string,
>(original: T[], current: T[], fields: readonly K[]) {
	const create = current
		.filter((node) => !original.some(({ id }) => id === node.id))
		.map((node) => ({
			node: Object.fromEntries(
				fields.map((field) => [field, node[field]]),
			) as Pick<T, K>,
		}));
	const deleteIds = original
		.filter(({ id }) => !current.some((node) => node.id === id))
		.map(({ id }) => id as string);
	const updates = current.flatMap((node) => {
		const orig = node.id && original.find(({ id }) => id === node.id);
		if (!orig) return [];
		const update = changedSets(orig, node, fields);
		return hasChanges(update) ? [{ id: orig.id as string, update }] : [];
	});

	return { create, deleteIds, updates };
}

export const diffLinks = (original: LinkFields[], current: LinkFields[]) =>
	diffNodes(original, current, [
		'note',
		'url',
	] satisfies UpdateFields<LinkUpdateInput>);

/**
 * Starts one `updateLinks` mutation per edited link.
 *
 * @param client - GraphQL client to run the mutations with.
 * @param updates - Edited links from `diffLinks`.
 * @returns The running mutations.
 */
export const updateLinkMutations = (
	client: Client,
	updates: ReturnType<typeof diffLinks>['updates'],
) =>
	updates.map(({ id, update }) =>
		client.mutation({
			updateLinks: {
				__args: { where: { id: { eq: id } }, update },
				links: { id: true },
			},
		}),
	);

export const linksUpdate = (links: ReturnType<typeof diffLinks>) =>
	links.create.length || links.deleteIds.length
		? [
				{
					create: links.create.length ? links.create : undefined,
					delete: nodeIdsWhere(links.deleteIds),
				},
			]
		: undefined;
