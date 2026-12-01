import { beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';

const mockRoute = { query: {} as Record<string, string | string[]> };
const mockRouter = { replace: vi.fn() };

vi.mock('vue-router', () => ({
	useRoute: () => mockRoute,
	useRouter: () => mockRouter,
}));

const { useListQuery } = await import('~/composables/use-list-query');

const createQuery = () =>
	useListQuery({
		filters: { status: 'ALL', classification: ['A', 'B', 'C'] },
		sort: {
			keys: ['start_date', 'created_at'],
			default: { key: 'start_date', order: 'descending' },
		},
	});

const lastReplacedQuery = () => mockRouter.replace.mock.lastCall?.[0].query;

describe('useListQuery', () => {
	beforeEach(() => {
		mockRoute.query = {};
		mockRouter.replace.mockClear();
	});

	test('falls back to defaults without a route query', () => {
		const { filters, sort, pagination, offset } = createQuery();

		expect(filters.value).toEqual({
			status: 'ALL',
			classification: ['A', 'B', 'C'],
		});
		expect(sort.value).toEqual({ key: 'start_date', order: 'descending' });
		expect(pagination.value).toEqual({ page: 1, pageSize: 50 });
		expect(offset.value).toBe(0);
	});

	test('reads filters, search, sort and pagination from the route query', () => {
		mockRoute.query = {
			status: 'PUBLISHED',
			classification: ['A', 'C'],
			q: 'budget',
			sortBy: 'created_at',
			sortOrder: 'asc',
			page: '3',
			pageSize: '20',
		};

		const { filters, search, sort, columnOrders, pagination, offset } =
			createQuery();

		expect(filters.value).toEqual({
			status: 'PUBLISHED',
			classification: ['A', 'C'],
		});
		expect(search.value).toBe('budget');
		expect(sort.value).toEqual({ key: 'created_at', order: 'ascending' });
		expect(columnOrders.value).toEqual({ created_at: 'ascending' });
		expect(pagination.value).toEqual({ page: 3, pageSize: 20 });
		expect(offset.value).toBe(40);
	});

	test('ignores an unknown sort key', () => {
		mockRoute.query = { sortBy: 'title' };

		expect(createQuery().sort.value.key).toBe('start_date');
	});

	test('writes only non-default values to the route query', async () => {
		const { filters, handleSort, pagination } = createQuery();

		filters.value.status = 'ERROR';
		filters.value.classification = ['C', 'B', 'A'];
		handleSort({ name: 'created_at', order: 'ascending' });
		await nextTick();
		pagination.value.page = 2;
		await nextTick();

		expect(lastReplacedQuery()).toEqual({
			status: 'ERROR',
			classification: undefined,
			q: undefined,
			sortBy: 'created_at',
			sortOrder: 'asc',
			page: 2,
			pageSize: undefined,
		});
	});

	test('goes back to the first page when filters, sort or search change', async () => {
		vi.useFakeTimers();
		mockRoute.query = { page: '4' };
		const {
			filters,
			handleSort,
			handleSearchChange,
			pagination,
			resetFilters,
		} = createQuery();

		filters.value.status = 'ERROR';
		await nextTick();
		expect(pagination.value.page).toBe(1);

		pagination.value.page = 4;
		handleSort({ name: 'created_at', order: 'descending' });
		await nextTick();
		expect(pagination.value.page).toBe(1);

		pagination.value.page = 4;
		handleSearchChange('budget');
		await nextTick();
		vi.advanceTimersByTime(1000);
		await nextTick();
		expect(pagination.value.page).toBe(1);
		expect(lastReplacedQuery()?.q).toBe('budget');

		resetFilters();
		expect(filters.value).toEqual({
			status: 'ALL',
			classification: ['A', 'B', 'C'],
		});

		vi.useRealTimers();
	});
});
