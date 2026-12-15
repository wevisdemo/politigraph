import { useStagedEditor } from '~/composables/use-staged-editor';
import { describe, expect, test } from 'vitest';
import { ref } from 'vue';

type Item = { id: string; name: string; mode?: 'new' | 'edited' | 'deleted' };

describe('useStagedEditor', () => {
	test('stages added and edited items, keeping a new item new', () => {
		const items = ref<Item[]>([{ id: 'a', name: 'A' }]);
		const editor = useStagedEditor(items);

		editor.add({ id: 'b', name: 'B' });
		editor.save();
		editor.edit(items.value[0]);
		editor.draft.value!.name = 'A2';
		expect(items.value[0].name).toBe('A');
		editor.save();
		editor.edit(items.value[1]);
		editor.save({ name: 'B2' });

		expect(items.value).toEqual([
			{ id: 'a', name: 'A2', mode: 'edited' },
			{ id: 'b', name: 'B2', mode: 'new' },
		]);
	});

	test('leaves the list untouched on cancel', () => {
		const items = ref<Item[]>([{ id: 'a', name: 'A' }]);
		const editor = useStagedEditor(items);

		editor.edit(items.value[0]);
		editor.draft.value!.name = 'A2';
		editor.cancel();
		editor.save();

		expect(items.value).toEqual([{ id: 'a', name: 'A' }]);
	});
});
