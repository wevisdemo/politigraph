import { fetchSortedPage } from '~/utils/sorted-page';
import { describe, expect, test, vi } from 'vitest';

const presentCount = 5;
const missingCount = 3;

const fetchPage = vi.fn(
	async (where: object | undefined, offset: number, limit: number) => {
		const isMissing = !JSON.stringify(where).includes('NOT');
		const prefix = isMissing ? 'missing' : 'present';
		const count = isMissing ? missingCount : presentCount;

		return {
			nodes: Array.from(
				{ length: Math.max(0, Math.min(limit, count - offset)) },
				(_, index) => `${prefix}-${offset + index}`,
			),
			totalCount: count,
		};
	},
);

const fetch = (
	key: string,
	order: 'ascending' | 'descending',
	offset: number,
) =>
	fetchSortedPage(
		{
			sort: { key, order },
			nullableKeys: ['updated_at'],
			where: { status: { eq: 'PUBLISHED' } },
			offset,
			limit: 4,
		},
		fetchPage,
	);

describe('fetchSortedPage', () => {
	test('fetches once with the filter as is when the sort key is not nullable', async () => {
		fetchPage.mockClear();

		await fetch('name', 'descending', 0);

		expect(fetchPage).toHaveBeenCalledOnce();
		expect(fetchPage).toHaveBeenCalledWith(
			{ status: { eq: 'PUBLISHED' } },
			0,
			4,
		);
	});

	test.each([
		['descending', 0, ['present-0', 'present-1', 'present-2', 'present-3']],
		['descending', 4, ['present-4', 'missing-0', 'missing-1', 'missing-2']],
		['descending', 6, ['missing-1', 'missing-2']],
		['ascending', 0, ['missing-0', 'missing-1', 'missing-2', 'present-0']],
		['ascending', 4, ['present-1', 'present-2', 'present-3', 'present-4']],
	] as const)(
		'sorts the nodes missing the key as the smallest, %s from offset %i',
		async (order, offset, nodes) => {
			expect(await fetch('updated_at', order, offset)).toEqual({
				nodes,
				totalCount: presentCount + missingCount,
			});
		},
	);
});
