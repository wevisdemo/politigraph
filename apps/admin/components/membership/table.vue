<script lang="ts" setup>
import { Add16, CheckmarkFilled16, Draggable16 } from '@carbon/icons-vue';
import { enumOrganizationType } from '@politigraph/graphql/genql';
import type { OrganizationWithPostsOption } from '~/composables/use-organizations-with-posts-options';
import type { MembershipDates, MembershipProp } from '~/types/membership';
import MembershipModal from './modal.vue';

defineProps<{
	organizationsOptions?: OrganizationWithPostsOption[] | null;
	memberType: 'Person' | 'Organization';
}>();

const memberships = defineModel<MembershipProp[] | null>('memberships');
const showMembershipDetails = ref(false);
const { markDeleted, undoDeleted } = useStagedDeletion(memberships);
const editor = useStagedEditor(memberships);
const { mode, draft: currentMembership } = editor;

const isFormValid = (m: MembershipProp): boolean => {
	return !!(
		m.post.organization.classification &&
		m.post.organization.id &&
		m.post.id
	);
};

const isMembershipAddDisabled = computed(() => {
	if (mode.value !== 'add' || !currentMembership.value) return false;
	return !isFormValid(currentMembership.value);
});

const handleAddMembership = () => {
	editor.add({
		id: crypto.randomUUID(),
		start_date: null,
		end_date: null,
		is_current: true,
		order: null,
		label: null,
		district_number: null,
		list_number: null,
		province: null,
		post: createEmptyMembershipPost(),
		links: [],
	});
	showMembershipDetails.value = true;
};

const handleEditMembership = (data: MembershipProp) => {
	editor.edit(data);
	showMembershipDetails.value = true;
};

const handleSaveMembership = (dates: MembershipDates) => {
	if (isMembershipAddDisabled.value || !currentMembership.value) return;

	const { id } = currentMembership.value;
	const isAdding = mode.value === 'add';

	editor.save({
		start_date: dates.start,
		end_date: dates.end,
		is_current: dates.isCurrent,
	});

	const added = memberships.value?.find((m) => m.id === id);
	if (!isAdding || !added) return;

	const earliestFirst = rows.value.filter((m) => m.id !== id).toReversed();
	applyOrders(
		earliestFirst
			.toSpliced(getInsertIndex(earliestFirst, added), 0, added)
			.toReversed(),
	);
};

const rows = computed(() =>
	(memberships.value ?? []).toSorted(byOrderDescending),
);

const draggedIndex = ref<number | null>(null);

const applyOrders = (latestFirst: MembershipProp[]) => {
	const orders = new Map(
		withRenumberedOrders(latestFirst).map(({ id, order }) => [id, order]),
	);

	memberships.value = memberships.value?.map((m) => {
		const order = orders.get(m.id) ?? m.order;
		return order === m.order ? m : { ...m, order, mode: m.mode ?? 'edited' };
	});
};

const moveMembership = (from: number, to: number) => {
	const moved = rows.value[from];
	if (!moved || from === to || to < 0 || to >= rows.value.length) return;

	applyOrders(rows.value.toSpliced(from, 1).toSpliced(to, 0, moved));
};

const handleDragStart = (event: DragEvent, index: number) => {
	draggedIndex.value = index;
	event.dataTransfer?.setData('text/plain', String(index));
	const row = (event.target as HTMLElement).closest('tr');
	if (row) event.dataTransfer?.setDragImage(row, 0, 0);
};

const handleDrop = (index: number) => {
	if (draggedIndex.value !== null) moveMembership(draggedIndex.value, index);
	draggedIndex.value = null;
};

const handleMoveKey = async (index: number, step: number, id: string) => {
	moveMembership(index, index + step);
	await nextTick();
	document.querySelector<HTMLElement>(`[data-drag-handle="${id}"]`)?.focus();
};
</script>

<template>
	<div>
		<cv-data-table-skeleton
			v-if="!memberships"
			title="Memberships"
			helper-text="การเป็นสมาชิกในองค์กรต่างๆ"
			:rows="3"
		/>

		<cv-data-table
			v-else
			:key="memberships.length"
			title="Memberships"
			helper-text="การเป็นสมาชิกในองค์กรต่างๆ"
		>
			<template #actions>
				<cv-button :icon="Add16" aria-label="Add" @click="handleAddMembership">
					Add
				</cv-button>
			</template>

			<template #headings>
				<cv-data-table-heading
					id="sb-title"
					heading="Organization"
					class="w-1/3"
				/>
				<cv-data-table-heading id="sb-post" heading="Post" class="w-1/4" />
				<cv-data-table-heading id="sb-created" heading="Start" class="w-1/4" />
				<cv-data-table-heading id="sb-lastupdate" heading="End" class="w-1/4" />
				<cv-data-table-heading
					id="sb-lastupdate"
					heading="Actions"
					class="w-1/4"
				/>
			</template>

			<template #data>
				<template v-if="memberships.length">
					<cv-data-table-row
						v-for="(m, index) in rows"
						:key="m.id"
						:class="editor.rowClass(m)"
						@dragover.prevent
						@drop.prevent="handleDrop(index)"
					>
						<cv-data-table-cell>
							<a
								:href="`/admin/organizations/${m.post?.organization?.id}`"
								class="space-x-1 hover:underline"
							>
								{{
									m.post?.organization?.classification ==
									enumOrganizationType.POLITICAL_PARTY
										? 'พรรค'
										: ''
								}}{{ m.post?.organization?.name ?? '-' }}

								<CheckmarkFilled16
									v-if="m.is_current"
									class="mb-0.5 inline text-[#0043CE]"
								/>
							</a>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">{{ m.post?.role ?? '-' }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">{{ formatMembershipStart(m) }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">{{ formatMembershipEnd(m) }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<div class="flex items-center gap-2">
								<UiStagedRowActions
									:deleted="m.mode === 'deleted'"
									@edit="handleEditMembership(m)"
									@delete="markDeleted(m.id)"
									@undo="undoDeleted(m.id)"
								/>
								<UiTooltip
									v-if="m.mode !== 'deleted'"
									tip="ลากขึ้น-ลง เพื่อเรียงลำดับใหม่"
								>
									<button
										type="button"
										draggable="true"
										class="flex cursor-grab p-2"
										aria-label="เรียงลำดับใหม่ (ลูกศรขึ้นหรือลง)"
										:data-drag-handle="m.id"
										@dragstart="handleDragStart($event, index)"
										@dragend="draggedIndex = null"
										@keydown.up.prevent="handleMoveKey(index, -1, m.id)"
										@keydown.down.prevent="handleMoveKey(index, 1, m.id)"
									>
										<Draggable16 />
									</button>
								</UiTooltip>
							</div>
						</cv-data-table-cell>
					</cv-data-table-row>
				</template>

				<ui-table-empty-state
					v-else
					message="No memberships found"
					:colspan="5"
				/>
			</template>
		</cv-data-table>

		<MembershipModal
			:visible="showMembershipDetails"
			:mode="mode"
			:membership="currentMembership"
			:organizations-options="organizationsOptions"
			:picked-posts="
				(memberships ?? [])
					.filter(({ mode }) => mode !== 'deleted')
					.map(({ post }) => post)
			"
			:disabled="isMembershipAddDisabled"
			:member-type="memberType"
			@update:visible="showMembershipDetails = false"
			@save="handleSaveMembership"
			@cancel="editor.cancel"
		/>
	</div>
</template>
