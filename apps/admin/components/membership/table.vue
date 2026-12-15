<script lang="ts" setup>
import { Add16, CheckmarkFilled16 } from '@carbon/icons-vue';
import { enumOrganizationType } from '@politigraph/graphql/genql';
import type { OrganizationWithPostsOption } from '~/composables/use-organizations-with-posts-options';
import type { MembershipProp } from '~/types/membership';
import { formatDate } from '~/utils/date';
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

const handleSaveMembership = (dates: {
	start: string | null;
	end: string | null;
}) => {
	if (isMembershipAddDisabled.value) return;

	editor.save({ start_date: dates.start || null, end_date: dates.end || null });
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
						v-for="m in memberships"
						:key="m.id"
						:class="editor.rowClass(m)"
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
									v-if="m.end_date === null"
									class="mb-0.5 inline text-[#0043CE]"
								/>
							</a>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">{{ m.post?.role ?? '-' }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">
								{{ formatDate(m.start_date ?? '') ?? '-' }}
							</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">{{ formatDate(m.end_date ?? '') ?? '-' }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<UiStagedRowActions
								:deleted="m.mode === 'deleted'"
								@edit="handleEditMembership(m)"
								@delete="markDeleted(m.id)"
								@undo="undoDeleted(m.id)"
							/>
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
