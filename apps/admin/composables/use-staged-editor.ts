import { ref, type Ref } from 'vue';

type StagedItem = { id: string; mode?: 'new' | 'edited' | 'deleted' };

export const stagedRowClass = (mode: StagedItem['mode']) => {
	if (mode === 'deleted') return '[&>td]:bg-unsaved-bg line-through';
	return mode ? '[&>td]:bg-unsaved-bg' : '';
};

/**
 * Edits a copy of a list item in a modal and stages it into the list on save, marking it as new or edited until the page is saved
 * @param items - list the saved items go into
 */
export function useStagedEditor<T extends StagedItem>(
	items: Ref<T[] | null | undefined>,
) {
	const mode = ref<'add' | 'edit' | null>(null);
	const draft = ref<T | null>(null) as Ref<T | null>;

	const add = (item: T) => {
		draft.value = item;
		mode.value = 'add';
	};

	const edit = (item: T) => {
		draft.value = JSON.parse(JSON.stringify(item));
		mode.value = 'edit';
	};

	const save = (changes: Partial<T> = {}) => {
		if (!draft.value) return;

		const saved: T = {
			...draft.value,
			...changes,
			mode:
				mode.value === 'add' || draft.value.mode === 'new' ? 'new' : 'edited',
		};

		items.value =
			mode.value === 'add'
				? [...(items.value ?? []), saved]
				: items.value?.map((item) => (item.id === saved.id ? saved : item));
		draft.value = null;
	};

	const cancel = () => {
		draft.value = null;
	};

	const rowClass = (item: T) => stagedRowClass(item.mode);

	return { mode, draft, add, edit, save, cancel, rowClass };
}
