import { useDebounce } from '@vueuse/core';
import {
	getArrayQueryParam,
	getNumberQueryParam,
	getStringQueryParam,
} from '~/utils/query';
import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

type FilterValues = Record<string, string | string[]>;
type SortOrder = 'ascending' | 'descending';
type SortState<S extends string> = { key: S; order: SortOrder };

type ListQueryOptions<F extends FilterValues> = {
	/** Default value of each filter, which is omitted from the URL. An array default also lists every option. */
	filters?: F;
	defaultPageSize?: number;
	searchDelay?: number;
};

type SortOptions<S extends string> = {
	sort: { keys: readonly S[]; default: SortState<S> };
};

type ListQuery<F extends FilterValues> = Omit<
	ReturnType<typeof createListQuery<F>>,
	'sort' | 'columnOrders' | 'handleSort'
>;

const isDefaultValue = (value: string | string[], defaultValue: unknown) =>
	Array.isArray(value) && Array.isArray(defaultValue)
		? value.length === defaultValue.length &&
			defaultValue.every((option) => value.includes(option))
		: value === defaultValue;

const getSortOrderQuery = (order: SortOrder) =>
	order === 'ascending' ? 'asc' : 'desc';

/**
 * Keeps a list page's filters, search, sort and pagination in sync with the
 * route query, omitting default values. Changing any of them except the
 * pagination goes back to the first page.
 *
 * @param options - Filter defaults, optional sort keys, page size and search delay.
 * @returns The list state, its handlers, and `queryKey` that changes whenever data should be refetched.
 */
export function useListQuery<F extends FilterValues, S extends string>(
	options: ListQueryOptions<F> & SortOptions<S>,
): ListQuery<F> & {
	sort: Ref<SortState<S>>;
	columnOrders: Ref<Partial<Record<S, SortOrder>>>;
	handleSort: (event: { name?: string; order: string }) => void;
};
export function useListQuery<F extends FilterValues>(
	options?: ListQueryOptions<F>,
): ListQuery<F>;
export function useListQuery<F extends FilterValues, S extends string>(
	options: ListQueryOptions<F> & Partial<SortOptions<S>> = {},
) {
	return createListQuery(options);
}

function createListQuery<F extends FilterValues, S extends string = string>(
	options: ListQueryOptions<F> & Partial<SortOptions<S>>,
) {
	const route = useRoute();
	const router = useRouter();
	const defaultFilters = options.filters ?? ({} as F);
	const defaultPageSize = options.defaultPageSize ?? 50;
	const sortOptions = options.sort;

	const filters = ref(
		Object.fromEntries(
			Object.entries(defaultFilters).map(([key, defaultValue]) => {
				if (!Array.isArray(defaultValue)) {
					return [key, getStringQueryParam(route.query[key], defaultValue)];
				}

				const value = getArrayQueryParam(route.query[key], defaultValue);

				return [key, value.length > 0 ? value : [...defaultValue]];
			}),
		) as F,
	) as Ref<F>;

	const resetFilters = () => {
		filters.value = structuredClone(defaultFilters);
	};

	const search = ref(getStringQueryParam(route.query.q));
	const debouncedSearch = useDebounce(search, options.searchDelay ?? 1000);
	const handleSearchChange = (query: string) => {
		search.value = query;
	};

	const sortQuery = {
		key: getStringQueryParam(route.query.sortBy),
		order: getStringQueryParam(route.query.sortOrder),
	};
	const sort = ref(
		sortOptions
			? {
					key:
						sortOptions.keys.find((key) => key === sortQuery.key) ??
						sortOptions.default.key,
					order:
						sortQuery.order === 'asc'
							? 'ascending'
							: sortQuery.order === 'desc'
								? 'descending'
								: sortOptions.default.order,
				}
			: null,
	) as Ref<SortState<S> | null>;
	// Only written for the sorted column: Carbon's third click emits 'none', which
	// is turned into ascending here and pushed back to the heading via its order prop
	const columnOrders = ref(
		sort.value ? { [sort.value.key]: sort.value.order } : {},
	) as Ref<Partial<Record<S, SortOrder>>>;
	const handleSort = ({ name, order }: { name?: string; order: string }) => {
		const key = sortOptions?.keys.find((sortKey) => sortKey === name);

		if (!key) return;

		const nextOrder = order === 'descending' ? 'descending' : 'ascending';

		columnOrders.value[key] = nextOrder;

		if (key !== sort.value?.key || nextOrder !== sort.value.order) {
			sort.value = { key, order: nextOrder };
		}
	};

	const pagination = ref({
		page: getNumberQueryParam(route.query.page, 1),
		pageSize: getNumberQueryParam(route.query.pageSize, defaultPageSize),
	});
	const offset = computed(
		() => (pagination.value.page - 1) * pagination.value.pageSize,
	);

	watch(
		() => JSON.stringify([filters.value, debouncedSearch.value, sort.value]),
		() => {
			pagination.value.page = 1;
		},
	);

	const urlQuery = computed(() => ({
		...Object.fromEntries(
			Object.entries(filters.value).map(([key, value]) => [
				key,
				isDefaultValue(value, defaultFilters[key]) ? undefined : value,
			]),
		),
		q: debouncedSearch.value || undefined,
		sortBy:
			sort.value && sort.value.key !== sortOptions?.default.key
				? sort.value.key
				: undefined,
		sortOrder:
			sort.value && sort.value.order !== sortOptions?.default.order
				? getSortOrderQuery(sort.value.order)
				: undefined,
		page: pagination.value.page !== 1 ? pagination.value.page : undefined,
		pageSize:
			pagination.value.pageSize !== defaultPageSize
				? pagination.value.pageSize
				: undefined,
	}));

	watch(urlQuery, (query) => {
		router.replace({ query: { ...route.query, ...query } });
	});

	const queryKey = computed(() =>
		JSON.stringify([
			filters.value,
			debouncedSearch.value,
			sort.value,
			pagination.value,
		]),
	);

	return {
		filters,
		resetFilters,
		search,
		debouncedSearch,
		handleSearchChange,
		sort,
		columnOrders,
		handleSort,
		pagination,
		offset,
		queryKey,
	};
}
