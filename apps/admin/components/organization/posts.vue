<script lang="ts" setup>
import { Add16, CheckmarkFilled16 } from '@carbon/icons-vue';
import type { Post } from '@politigraph/graphql/genql';
import type { PeopleOption } from '~/composables/use-people-options';
import { useToastNotification } from '~/composables/use-toast-notification';
import type { MembershipDates, MembershipProp } from '~/types/membership';
import { formatDate, parseDate, serializeDate } from '~/utils/date';
import MembershipModal from '../membership/modal.vue';

export type PostProp = Pick<Post, 'id' | 'role' | 'start_date' | 'end_date'> & {
	mode?: 'new' | 'edited' | 'deleted';
	membershipCount?: number;
	memberships?: MembershipProp[];
};

const posts = defineModel<PostProp[] | null>('posts');
const peopleOptions = defineModel<PeopleOption[] | null>('peopleOptions');
const organizationOptions = defineModel<Array<{
	label: string;
	value: string;
}> | null>('organizationOptions');
const props = withDefaults(
	defineProps<{
		defaultStartDate?: string | null;
		defaultEndDate?: string | null;
		organization?: { id: string; name: string; classification: string } | null;
	}>(),
	{
		defaultStartDate: null,
		defaultEndDate: null,
		organization: null,
	},
);
const emit = defineEmits<{
	'member-type-change': [type: 'Person' | 'Organization'];
}>();
const graphqlClient = useGraphqlClient();
const showPostDetails = ref(false);
const postDeletion = useStagedDeletion(posts);
const postEditor = useStagedEditor(posts);
const { mode, draft: currentPost } = postEditor;

const modalDate = ref<{
	start: Date | string | null;
	end: Date | string | null;
}>({
	start: null,
	end: null,
});

const loadedRelatedMembershipPostId = ref<string | null>(null);

const postMemberships = ref<MembershipProp[]>([]);
const originalPostMemberships = ref<MembershipProp[]>([]);
const postMembershipDeletion = useStagedDeletion(postMemberships);
const postMembershipEditor = useStagedEditor(postMemberships);
const { mode: postMembershipsMode, draft: currentPostMembership } =
	postMembershipEditor;
const showPostMembershipModal = ref(false);

const getEffectiveMembershipCount = (post: PostProp): number =>
	post.memberships
		? post.memberships.filter((m) => m.mode !== 'deleted').length
		: (post.membershipCount ?? 0);

const isPostAddDisabled = computed(() => {
	return !(currentPost.value?.role?.trim().length ?? 0);
});

const isPostMembershipAddDisabled = computed(() => {
	if (!currentPostMembership.value) return true;
	return !currentPostMembership.value.member?.id;
});

const handleAddPost = () => {
	postEditor.add({
		id: crypto.randomUUID(),
		role: '',
		start_date: props.defaultStartDate,
		end_date: props.defaultEndDate,
	});
	modalDate.value = {
		start: parseDate(props.defaultStartDate),
		end: parseDate(props.defaultEndDate),
	};
	showPostDetails.value = true;
};

const handleEditPost = (post: PostProp) => {
	postEditor.edit(post);
	modalDate.value = {
		start: parseDate(post.start_date ?? ''),
		end: parseDate(post.end_date ?? ''),
	};
	showPostDetails.value = true;
};

const handleSavePost = () => {
	if (isPostAddDisabled.value) return;

	postEditor.save({
		start_date: serializeDate(modalDate.value.start),
		end_date: serializeDate(modalDate.value.end),
		...(loadedRelatedMembershipPostId.value === currentPost.value?.id && {
			memberships: [...postMemberships.value],
		}),
	});
	showPostDetails.value = false;
};

const handleCancelPost = () => {
	showPostDetails.value = false;
	postEditor.cancel();
};

const loadRelatedMemberships = async (postId: string) => {
	const toast = useToastNotification();
	try {
		const { posts: postsResult } = await graphqlClient.query({
			posts: {
				__args: {
					where: { id: { eq: postId } },
				},
				id: true,
				memberships: {
					id: true,
					start_date: true,
					end_date: true,
					is_current: true,
					order: true,
					label: true,
					province: true,
					district_number: true,
					list_number: true,
					links: {
						id: true,
						url: true,
						note: true,
					},
					member: {
						on_Person: {
							__typename: true,
							id: true,
							name: true,
						},
						on_Organization: {
							__typename: true,
							id: true,
							name: true,
						},
					},
				},
			},
		});

		const post = postsResult[0];
		const orgId = props.organization?.id ?? '';
		const orgName = props.organization?.name ?? '';
		const orgClassification = props.organization?.classification ?? '';

		const mapped: MembershipProp[] = (post?.memberships ?? []).map(
			(m: {
				id: string;
				start_date: string | null;
				end_date: string | null;
				is_current: boolean;
				order: number | null;
				label: string | null;
				province: string | null;
				district_number: number | null;
				list_number: number | null;
				links: Array<{ id: string; url: string; note: string | null }>;
				member?: {
					__typename?: string;
					id: string;
					name: string;
				} | null;
			}) => {
				const member = m.member;
				const resolvedType: 'Person' | 'Organization' =
					member?.__typename === 'Organization' ? 'Organization' : 'Person';

				return {
					id: m.id,
					start_date: m.start_date,
					end_date: m.end_date,
					is_current: m.is_current,
					order: m.order,
					label: m.label,
					province: m.province,
					district_number: m.district_number,
					list_number: m.list_number,
					links: m.links ?? [],
					post: {
						id: postId,
						role: currentPost.value?.role ?? '',
						organization: {
							id: orgId,
							name: orgName,
							classification: orgClassification,
						},
					},
					member: member ? { id: member.id, name: member.name } : null,
					memberType: resolvedType,
				};
			},
		);

		postMemberships.value = currentPost.value?.memberships ?? mapped;
		originalPostMemberships.value = structuredClone(mapped);
		loadedRelatedMembershipPostId.value = postId;
	} catch {
		toast.show({
			kind: 'warning',
			title: 'Failed to load post memberships',
		});
	}
};

const handleAddPostMembership = () => {
	if (!currentPost.value) return;
	const p = currentPost.value;
	postMembershipEditor.add({
		id: crypto.randomUUID(),
		start_date: p.start_date ?? serializeDate(new Date()),
		end_date: p.end_date ?? null,
		is_current: !p.end_date,
		order: null,
		label: null,
		district_number: null,
		list_number: null,
		province: null,
		links: [],
		post: {
			id: p.id,
			role: p.role,
			organization: {
				id: props.organization?.id ?? '',
				name: props.organization?.name ?? '',
				classification: props.organization?.classification ?? '',
			},
		},
		member: null,
		memberType: '',
	});
	showPostMembershipModal.value = true;
};

const handleEditPostMembership = (m: MembershipProp) => {
	postMembershipEditor.edit(m);
	showPostMembershipModal.value = true;
};

const handleSavePostMembership = (dates: MembershipDates) => {
	if (isPostMembershipAddDisabled.value) return;

	postMembershipEditor.save({
		start_date: dates.start,
		end_date: dates.end,
		is_current: dates.isCurrent,
	});
};

const activePostMemberships = computed(() =>
	postMemberships.value.filter((m) => m.mode !== 'deleted'),
);

const sortedPostMemberships = computed(() =>
	postMemberships.value.toSorted(byCurrentThenLatestStart),
);

watch(
	() => [showPostDetails.value, mode.value, currentPost.value?.id] as const,
	async ([visible, currentMode, postId]) => {
		if (!visible || currentMode !== 'edit' || !postId) {
			postMemberships.value = [];
			loadedRelatedMembershipPostId.value = null;
			return;
		}

		if (loadedRelatedMembershipPostId.value === postId) {
			return;
		}

		await loadRelatedMemberships(postId);
	},
);
</script>
<template>
	<div>
		<cv-data-table-skeleton
			v-if="!posts"
			title="Posts"
			helper-text="ตำแหน่งในองค์กรทั้งหมด"
			:rows="3"
		/>

		<cv-data-table
			v-else
			:key="posts.length"
			title="Posts"
			helper-text="ตำแหน่งในองค์กรทั้งหมด"
		>
			<template #actions>
				<cv-button :icon="Add16" aria-label="Add" @click="handleAddPost">
					Add
				</cv-button>
			</template>

			<template #headings>
				<cv-data-table-heading id="sb-role" heading="Role" class="w-1/3" />
				<cv-data-table-heading
					id="sb-start-date"
					heading="Start"
					class="w-1/5"
				/>
				<cv-data-table-heading id="sb-end-date" heading="End" class="w-1/5" />
				<cv-data-table-heading
					id="sb-membership-count"
					heading="Memberships"
					class="w-1/6"
				/>
				<cv-data-table-heading
					id="sb-actions"
					heading="Actions"
					class="w-1/6"
				/>
			</template>

			<template #data>
				<template v-if="posts.length">
					<cv-data-table-row
						v-for="post in posts"
						:id="post.id"
						:key="post.id"
						:value="post.id"
						:class="postEditor.rowClass(post)"
					>
						<cv-data-table-cell>
							<p class="text-sm">{{ post.role || '-' }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">
								{{ formatDate(post.start_date ?? '') ?? '-' }}
							</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">
								{{ formatDate(post.end_date ?? '') ?? '-' }}
							</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<p class="text-sm">{{ getEffectiveMembershipCount(post) }}</p>
						</cv-data-table-cell>
						<cv-data-table-cell>
							<UiStagedRowActions
								:deleted="post.mode === 'deleted'"
								@edit="handleEditPost(post)"
								@delete="postDeletion.markDeleted(post.id)"
								@undo="postDeletion.undoDeleted(post.id)"
							/>
						</cv-data-table-cell>
					</cv-data-table-row>
				</template>

				<ui-table-empty-state v-else message="No posts found" :colspan="5" />
			</template>
		</cv-data-table>

		<cv-modal
			class="post-modal"
			:visible="showPostDetails"
			auto-hide-off
			:primary-button-disabled="isPostAddDisabled"
			size="md"
			@modal-hide-request="handleCancelPost"
			@primary-click="handleSavePost"
			@secondary-click="handleCancelPost"
		>
			<template #title>
				<span class="capitalize">{{ mode ?? '' }}</span> Post
			</template>

			<template #content>
				<div v-if="currentPost" class="flex flex-col gap-5">
					<cv-text-input
						v-model="currentPost.role"
						label="Role*"
						helper-text="ชื่อตำแหน่งแบบสั้น"
					/>

					<div class="flex flex-row gap-5">
						<FormDatePicker v-model="modalDate.start" label="Start" clearable />
						<FormDatePicker v-model="modalDate.end" label="End" clearable />
					</div>

					<template v-if="mode === 'edit' && currentPost?.mode !== 'new'">
						<cv-data-table-skeleton
							v-if="loadedRelatedMembershipPostId !== currentPost.id"
							title="Memberships"
							:rows="3"
						/>

						<cv-data-table
							v-else
							title="Memberships"
							:helper-text="`มี ${activePostMemberships.length} คนหรือองค์กรที่เชื่อมกับตำแหน่งนี้`"
							row-size="compact"
							sticky-header
						>
							<template #actions>
								<cv-button
									:icon="Add16"
									aria-label="Add Membership"
									@click="handleAddPostMembership"
								>
									Add
								</cv-button>
							</template>

							<template #headings>
								<cv-data-table-heading
									id="sb-member-name"
									heading="Member"
									class="w-1/2"
								/>
								<cv-data-table-heading
									id="sb-membership-start"
									heading="Start"
									class="w-1/6"
								/>
								<cv-data-table-heading
									id="sb-membership-end"
									heading="End"
									class="w-1/6"
								/>
								<cv-data-table-heading
									id="sb-membership-actions"
									heading="Actions"
									class="w-1/6"
								/>
							</template>

							<template #data>
								<template v-if="postMemberships.length">
									<cv-data-table-row
										v-for="m in sortedPostMemberships"
										:key="m.id"
										:class="membershipRowClass(m, originalPostMemberships)"
									>
										<cv-data-table-cell class="w-1/2">
											<p class="text-sm">
												{{ m.member?.name ?? '-' }}
												<CheckmarkFilled16
													v-if="m.is_current"
													class="mb-0.5 inline text-[#0043CE]"
												/>
											</p>
										</cv-data-table-cell>
										<cv-data-table-cell class="w-1/6">
											<p class="text-sm">{{ formatMembershipStart(m) }}</p>
										</cv-data-table-cell>
										<cv-data-table-cell class="w-1/6">
											<p class="text-sm">{{ formatMembershipEnd(m) }}</p>
										</cv-data-table-cell>
										<cv-data-table-cell class="w-1/6">
											<UiStagedRowActions
												:deleted="m.mode === 'deleted'"
												compact
												@edit="handleEditPostMembership(m)"
												@delete="postMembershipDeletion.markDeleted(m.id)"
												@undo="postMembershipDeletion.undoDeleted(m.id)"
											/>
										</cv-data-table-cell>
									</cv-data-table-row>
								</template>

								<ui-table-empty-state
									v-else
									message="No memberships found"
									:colspan="4"
								/>
							</template>
						</cv-data-table>
					</template>

					<p v-else class="text-sm text-[#525252]">
						Membership can be added after the post has been successfully created
						and saved.
					</p>
				</div>
			</template>

			<template #secondary-button> Cancel </template>
			<template #primary-button>
				{{ mode == 'add' ? 'Add' : 'Update' }}
			</template>
		</cv-modal>

		<MembershipModal
			class="post-membership-modal"
			:visible="showPostMembershipModal"
			:mode="postMembershipsMode"
			:membership="currentPostMembership"
			:disabled="isPostMembershipAddDisabled"
			member-type="Person"
			variant="post-fixed"
			:fixed-post="
				currentPost && props.organization
					? {
							id: currentPost.id,
							role: currentPost.role,
							organization: {
								id: props.organization.id,
								name: props.organization.name,
								classification: props.organization.classification,
							},
						}
					: null
			"
			:people-options="peopleOptions"
			:organization-options="organizationOptions"
			@update:visible="showPostMembershipModal = false"
			@save="handleSavePostMembership"
			@cancel="postMembershipEditor.cancel"
			@member-type-change="
				(type: 'Person' | 'Organization') => emit('member-type-change', type)
			"
		/>
	</div>
</template>

<style scoped>
:deep(.post-modal .bx--btn--icon-only) {
	min-height: 0;
	padding: 0;
}
</style>
