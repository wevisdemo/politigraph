<script setup lang="ts">
import { DocumentView16, Save16, View16, ViewOff16 } from '@carbon/icons-vue';
import type { PublishStatus } from '@politigraph/graphql/genql';
import type { DeletableEntity } from '~/composables/use-entity-deletion';
import type { FunctionalComponent } from 'vue';

const props = defineProps<{
	title?: string;
	entity?: DeletableEntity;
	entityId?: string;
	publishStatus?: PublishStatus;
	originalDocumentUrl?: string;
	isPublishingDisabled?: boolean;
	isSaveDisabled?: boolean;
	isUnchanged?: boolean;
	saveLabel?: string;
	saveIcon?: FunctionalComponent;
	hideUnpublishedNotice?: boolean;
	pendingDeletions?: { label: string; count: number }[];
	pendingUnlinks?: { label: string; count: number }[];
}>();

const emit = defineEmits(['togglePublishStatus', 'save']);

const deletions = computed(
	() => props.pendingDeletions?.filter(({ count }) => count > 0) ?? [],
);
const unlinks = computed(
	() => props.pendingUnlinks?.filter(({ count }) => count > 0) ?? [],
);
const isConfirmingDeletion = ref(false);

const requestSave = () => {
	if (deletions.value.length || unlinks.value.length) {
		isConfirmingDeletion.value = true;
	} else {
		emit('save');
	}
};

const confirmSave = () => {
	isConfirmingDeletion.value = false;
	emit('save');
};

const status = computed(() => props.publishStatus ?? 'PUBLISHED');
const isPublished = computed(() => status.value === 'PUBLISHED');
const save = computed(() => ({
	label: props.saveLabel ?? 'Save Changes',
	icon: props.saveIcon ?? Save16,
}));
</script>

<template>
	<cv-skeleton-text v-if="!title" class="my-6" heading :line-count="2" />
	<div v-else class="my-4 flex flex-col gap-4">
		<div class="flex flex-row items-center gap-2">
			<PublishStatusTag class="mr-auto" :status="status" />

			<UiDeleteEntityButton
				v-if="entity && entityId"
				:id="entityId"
				:entity="entity"
				:name="title"
			/>
			<a
				v-if="originalDocumentUrl"
				:href="originalDocumentUrl"
				rel="noopener noreferrer"
				target="_blank"
			>
				<cv-button :icon="DocumentView16" kind="ghost">
					View Original
				</cv-button>
			</a>
			<cv-button
				v-if="publishStatus"
				default="Unpublish"
				:icon="isPublished ? ViewOff16 : View16"
				kind="tertiary"
				:disabled="isPublishingDisabled"
				@click="$emit('togglePublishStatus')"
			>
				{{ isPublished ? 'Unpublish' : 'Publish' }}
			</cv-button>
			<cv-button
				:default="save.label"
				:icon="save.icon"
				:disabled="isSaveDisabled || isUnchanged"
				:title="isUnchanged ? 'No changes to save' : undefined"
				type="submit"
				@click="requestSave"
			>
				{{ save.label }}
			</cv-button>
			<UiDeleteModal
				class="save-deletion-modal"
				:visible="isConfirmingDeletion"
				:title="deletions.length ? 'Save and delete?' : 'Save and unlink?'"
				confirm-label="Save"
				@confirm="confirmSave"
				@cancel="isConfirmingDeletion = false"
			>
				<template v-if="deletions.length">
					<p class="p-0">Saving will permanently delete:</p>
					<ul class="list-disc pl-6">
						<li v-for="{ label, count } in deletions" :key="label">
							{{ count.toLocaleString() }} {{ label
							}}{{ count === 1 ? '' : 's' }}
						</li>
					</ul>
				</template>
				<template v-if="unlinks.length">
					<p class="p-0">Saving will unlink this {{ entity }} from:</p>
					<ul class="list-disc pl-6">
						<li v-for="{ label, count } in unlinks" :key="label">
							{{ count.toLocaleString() }} {{ label
							}}{{ count === 1 ? '' : 's' }}
						</li>
					</ul>
				</template>
			</UiDeleteModal>
		</div>
		<h1 class="md:min-w-xl font-normal">
			{{ title }}
		</h1>
		<slot />
	</div>

	<cv-inline-notification
		v-if="!isPublished && !hideUnpublishedNotice"
		low-contrast
		kind="warning"
		title="This item is unpublished"
		sub-title="It is not visible in public view."
		hide-close-button
	/>
</template>
