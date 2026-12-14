import { useStagedDeletion } from '~/composables/use-staged-deletion';
import { describe, expect, test } from 'vitest';
import { ref } from 'vue';

describe('useStagedDeletion', () => {
	test.each([undefined, 'new', 'edited'] as const)(
		'restores %s mode on undo, leaving other items untouched',
		(mode) => {
			const original = [
				{ id: 'a', mode },
				{ id: 'b', mode: 'edited' as const },
			];
			const items = ref([...original]);
			const { markDeleted, undoDeleted } = useStagedDeletion(items);

			markDeleted('a');
			markDeleted('a');
			expect(items.value).toEqual([{ id: 'a', mode: 'deleted' }, original[1]]);

			undoDeleted('a');
			expect(items.value).toEqual(original);
		},
	);
});
