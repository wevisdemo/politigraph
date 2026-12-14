import type { Ref } from 'vue';

type StagedMode = 'new' | 'edited' | 'deleted';
type StagedItem = { id: string; mode?: StagedMode };

/**
 * Marks list items as deleted until the page is saved, remembering each item's previous mode so the deletion can be undone
 * @param items - list whose items are marked
 */
export function useStagedDeletion<T extends StagedItem>(
	items: Ref<T[] | null | undefined>,
) {
	const previousModes = new Map<string, StagedMode | undefined>();

	const markDeleted = (id: string) => {
		items.value = items.value?.map((item) => {
			if (item.id !== id || item.mode === 'deleted') return item;
			previousModes.set(id, item.mode);
			return { ...item, mode: 'deleted' };
		});
	};

	const undoDeleted = (id: string) => {
		items.value = items.value?.map((item) =>
			item.id === id && item.mode === 'deleted'
				? { ...item, mode: previousModes.get(id) }
				: item,
		);
	};

	return { markDeleted, undoDeleted };
}
