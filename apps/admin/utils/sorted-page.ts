type Page<T> = { nodes: T[]; totalCount: number };

type SortedPageOptions<W> = {
	sort: { key: string; order: 'ascending' | 'descending' };
	/** Sort keys that can be null, which are sorted as the smallest value */
	nullableKeys: readonly string[];
	where?: W;
	offset: number;
	limit: number;
};

/**
 * Fetches a page of a sorted list. Neo4j sorts null as the largest value, so for
 * a nullable key, the nodes on the leading side (having the key when descending,
 * missing it when ascending) are fetched first and the rest of the page is filled
 * with the others, making null the smallest value.
 *
 * @param options - Sort state, nullable sort keys, filter and page range.
 * @param fetchPage - Fetches the nodes matching a filter in a page range, with their total count.
 * @returns The nodes of the page and the total count of the filtered list.
 */
export async function fetchSortedPage<W extends object, T>(
	{ sort, nullableKeys, where, offset, limit }: SortedPageOptions<W>,
	fetchPage: (
		where: W | undefined,
		offset: number,
		limit: number,
	) => Promise<Page<T>>,
): Promise<Page<T>> {
	if (!nullableKeys.includes(sort.key)) {
		return fetchPage(where, offset, limit);
	}

	const withCondition = (condition: object) =>
		({ AND: [...(where ? [where] : []), condition] }) as W;
	const isNull = { [sort.key]: { eq: null } };
	const [leadingCondition, trailingCondition] =
		sort.order === 'descending'
			? [{ NOT: isNull }, isNull]
			: [isNull, { NOT: isNull }];

	const leading = await fetchPage(
		withCondition(leadingCondition),
		offset,
		limit,
	);
	const trailing = await fetchPage(
		withCondition(trailingCondition),
		Math.max(0, offset - leading.totalCount),
		limit - leading.nodes.length,
	);

	return {
		nodes: [...leading.nodes, ...trailing.nodes],
		totalCount: leading.totalCount + trailing.totalCount,
	};
}
