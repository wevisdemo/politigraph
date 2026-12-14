<script setup lang="ts">
import { Launch16, TrashCan16, Undo16 } from '@carbon/icons-vue';
import type { Link } from '@politigraph/graphql/genql';
import { watch } from 'vue';

type LinkItem = Pick<Link, 'id' | 'note' | 'url'>;

const props = defineProps<{ links: LinkItem[] }>();
const emit = defineEmits<{ (e: 'update:links', value: LinkItem[]): void }>();
const localLinks = ref<LinkItem[]>([...props.links]);
const deletedIndexes = ref(new Set<number>());

watch(
	[localLinks, deletedIndexes],
	() => {
		emit(
			'update:links',
			localLinks.value.filter((_, i) => !deletedIndexes.value.has(i)),
		);
	},
	{ deep: true },
);

const addLink = () => {
	localLinks.value = [...localLinks.value, { id: '', note: '', url: '' }];
};

const updateLink = (index: number, key: 'note' | 'url', value: string) => {
	localLinks.value[index][key] = value ?? '';
};
</script>
<template>
	<div
		v-for="(link, i) in localLinks"
		:key="link.id || i"
		class="flex flex-col gap-3"
		:class="
			deletedIndexes.has(i)
				? 'bg-unsaved-bg line-through [&_input]:line-through'
				: ''
		"
	>
		<div class="flex flex-row items-center justify-between">
			<h6>{{ `Link ${i + 1}` }}</h6>
			<cv-button
				v-if="deletedIndexes.has(i)"
				kind="ghost"
				:icon="Undo16"
				@click="deletedIndexes.delete(i)"
			>
				Undo
			</cv-button>
			<div v-else class="flex flex-row items-center">
				<a
					v-if="link.url"
					:href="link.url"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex min-h-12 items-center gap-2 bg-transparent px-4 text-[0.875rem] leading-[1.28572] text-[#0f62fe] no-underline hover:bg-[#e5e5e5] hover:text-[#0043ce]"
				>
					Open <Launch16 />
				</a>
				<cv-button
					kind="danger--ghost"
					:icon="TrashCan16"
					@click="deletedIndexes.add(i)"
				>
					Delete
				</cv-button>
			</div>
		</div>
		<cv-text-input
			label="Notes"
			:model-value="link.note"
			:readonly="deletedIndexes.has(i)"
			@update:model-value="(val: string) => updateLink(i, 'note', val)"
		/>
		<cv-text-input
			label="URL"
			:model-value="link.url"
			:readonly="deletedIndexes.has(i)"
			@update:model-value="(val: string) => updateLink(i, 'url', val)"
		/>
	</div>
	<cv-button
		class="mt-3"
		default="Add Another Item"
		kind="tertiary"
		@click="addLink"
	>
		Add a link
	</cv-button>
</template>
