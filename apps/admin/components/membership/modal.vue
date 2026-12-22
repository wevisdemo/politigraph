<script lang="ts" setup>
import { enumOrganizationType } from '@politigraph/graphql/genql';
import type { OrganizationWithPostsOption } from '~/composables/use-organizations-with-posts-options';
import type { PeopleOption } from '~/composables/use-people-options';
import type { MembershipDates, MembershipProp } from '~/types/membership';
import { RepresentativeLabel } from '~/types/membership';

type FixedPost = {
	id: string;
	role: string;
	organization: { id: string; name: string; classification: string };
};

const props = withDefaults(
	defineProps<{
		visible: boolean;
		mode: 'add' | 'edit' | null;
		membership: MembershipProp | null;
		organizationsOptions?: OrganizationWithPostsOption[] | null;
		disabled: boolean;
		memberType: 'Person' | 'Organization';
		variant?: 'member-fixed' | 'post-fixed';
		fixedPost?: FixedPost | null;
		peopleOptions?: PeopleOption[] | null;
		organizationOptions?: Array<{ label: string; value: string }> | null;
		pickedPosts?: MembershipProp['post'][];
	}>(),
	{
		pickedPosts: () => [],
		variant: 'member-fixed',
		organizationsOptions: null,
		fixedPost: null,
		peopleOptions: null,
		organizationOptions: null,
	},
);

const emit = defineEmits<{
	'update:visible': [value: boolean];
	save: [dates: MembershipDates];
	cancel: [];
	'member-type-change': [type: 'Person' | 'Organization'];
}>();

const genId = () => crypto.randomUUID();

const organizationClassification = [
	{
		name: enumOrganizationType.HOUSE_OF_REPRESENTATIVE,
		label: 'สส.',
		value: enumOrganizationType.HOUSE_OF_REPRESENTATIVE,
	},
	{
		name: enumOrganizationType.HOUSE_OF_SENATE,
		label: 'สว.',
		value: enumOrganizationType.HOUSE_OF_SENATE,
	},
	{
		name: enumOrganizationType.CABINET,
		label: 'ครม.',
		value: enumOrganizationType.CABINET,
	},
	{
		name: enumOrganizationType.POLITICAL_PARTY,
		label: 'พรรคการเมือง',
		value: enumOrganizationType.POLITICAL_PARTY,
	},
	{
		name: enumOrganizationType.PRIVATE_ORGANIZATION,
		label: 'หน่วยงานเอกชน',
		value: enumOrganizationType.PRIVATE_ORGANIZATION,
	},
];

const getOrganizationOptions = (classification: string) => {
	const org = props.organizationsOptions?.filter(
		(o) => o.classification === classification,
	);
	return (
		org?.map((o) => ({
			label: o.label,
			value: o.value,
			classification: o.classification,
			posts: o.posts,
		})) || []
	);
};

const getPostOptionsForOrg = (orgId: string) => {
	if (!orgId || !props.organizationsOptions) return [];
	const org = props.organizationsOptions.find((o) => o.value === orgId);
	return org?.posts || [];
};

const dateFields = [
	{
		key: 'start' as const,
		label: 'Start Date*',
		unknownLabel: 'ไม่ทราบวันที่เริ่ม',
	},
	{
		key: 'end' as const,
		label: 'End Date*',
		unknownLabel: 'ไม่ทราบวันที่สิ้นสุด',
	},
];

const membershipStatusOptions = [
	{ label: 'ยังเป็นสมาชิก', value: 'current' },
	{ label: 'สิ้นสุดสมาชิกภาพแล้ว', value: 'ended' },
];

const modalDate = ref<{ start: string | null; end: string | null }>({
	start: null,
	end: null,
});

const unknownDate = ref({ start: false, end: false });

const membershipStatus = ref('current');
const isCurrent = computed(() => membershipStatus.value === 'current');

watch(
	() => props.membership,
	(m) => {
		modalDate.value = {
			start: m?.start_date ?? null,
			end: m?.end_date ?? null,
		};
		unknownDate.value = {
			start: props.mode === 'edit' && !m?.start_date,
			end: !!m && !m.is_current && !m.end_date,
		};
		membershipStatus.value = (m?.is_current ?? true) ? 'current' : 'ended';
	},
);

const setUnknownDate = (key: 'start' | 'end', unknown: boolean) => {
	unknownDate.value[key] = unknown;
	if (unknown) modalDate.value[key] = null;
};

const handleCancel = () => {
	emit('cancel');
	emit('update:visible', false);
};

const isDateMissing = (key: 'start' | 'end') =>
	!modalDate.value[key] && !unknownDate.value[key];

const isSaveDisabled = computed(
	() =>
		props.disabled ||
		isDateMissing('start') ||
		(!isCurrent.value && isDateMissing('end')),
);

const handleSave = () => {
	if (isSaveDisabled.value) return;
	emit('save', {
		start: modalDate.value.start,
		end: isCurrent.value ? null : modalDate.value.end,
		isCurrent: isCurrent.value,
	});
	emit('update:visible', false);
};

const onClassificationChange = (newClassification: string) => {
	if (!props.membership) return;

	props.membership.post.organization.classification = newClassification;
	props.membership.post.id = '';
	props.membership.post.role = '';
	props.membership.post.organization.id = '';
	props.membership.post.organization.name = '';
};

const handleOrgNameChange = (selectedValue: string) => {
	if (!props.membership) return;

	const options = getOrganizationOptions(
		props.membership.post.organization.classification,
	);
	const selected = options.find((opt) => opt.value === selectedValue);

	props.membership.post.organization.id = selected?.value ?? '';
	props.membership.post.organization.name = selected?.label ?? '';
};

const typedRole = ref('');

watch(
	() => [props.membership, props.membership?.post.organization.id],
	() => {
		typedRole.value = '';
	},
);

const existingPostOptions = computed(() => {
	const post = props.membership?.post;
	if (!post) return [];

	const newPostIds = [
		...new Set(
			[...props.pickedPosts, post]
				.filter(
					({ id, organization }) =>
						isNewPostId(id) && organization.id === post.organization.id,
				)
				.map(({ id }) => id),
		),
	];

	return [
		...getPostOptionsForOrg(post.organization.id),
		...newPostIds.map((id) => ({ label: getNewPostRole(id), value: id })),
	];
});

const createPostOption = computed(() =>
	getCreatePostOption(existingPostOptions.value, typedRole.value),
);

const postOptions = computed(() => [
	...existingPostOptions.value,
	...(createPostOption.value ? [createPostOption.value] : []),
]);

const handleRoleInput = (selectedValue: string) => {
	if (!props.membership) return;

	props.membership.post.id = selectedValue ?? '';
	props.membership.post.role = isNewPostId(props.membership.post.id)
		? getNewPostRole(props.membership.post.id)
		: (postOptions.value.find((opt) => opt.value === selectedValue)?.label ??
			'');
};

const resolvedClassification = computed(() =>
	props.variant === 'post-fixed'
		? props.fixedPost?.organization?.classification
		: props.membership?.post.organization?.classification,
);

const memberTypeOptions = [
	{ label: 'Person', value: 'Person' },
	{ label: 'Organization', value: 'Organization' },
];

const handleMemberTypeChange = (newType: string) => {
	if (!props.membership) return;
	const validType = memberTypeOptions.find((opt) => opt.value === newType);
	if (!validType) return;
	props.membership.memberType = validType.value as 'Person' | 'Organization';
	props.membership.member = null;
	emit('member-type-change', validType.value as 'Person' | 'Organization');
};

watch(
	() => props.visible,
	(visible) => {
		if (visible && props.membership?.memberType) {
			emit('member-type-change', props.membership.memberType);
		}
	},
	{ immediate: true },
);

const handlePersonChange = (selectedValue: string) => {
	if (!props.membership) return;
	const selected = props.peopleOptions?.find(
		(opt) => opt.value === selectedValue,
	);
	if (selected) {
		props.membership.member = { id: selected.value, name: selected.name };
		props.membership.memberType = 'Person';
	}
};

const handleOrgMemberChange = (selectedValue: string) => {
	if (!props.membership) return;
	const selected = props.organizationOptions?.find(
		(opt) => opt.value === selectedValue,
	);
	if (selected) {
		props.membership.member = { id: selected.value, name: selected.label };
		props.membership.memberType = 'Organization';
	}
};
</script>

<template>
	<cv-modal
		class="membership-modal"
		:visible="visible"
		auto-hide-off
		:primary-button-disabled="isSaveDisabled"
		size="md"
		@modal-hide-request="handleCancel"
		@primary-click="handleSave"
		@secondary-click="handleCancel"
	>
		<template #title>
			<span class="capitalize">{{ mode ?? '' }}</span> Membership
		</template>

		<template #content>
			<div v-if="membership" class="flex flex-col gap-5">
				<div v-if="variant === 'post-fixed'" class="flex flex-col gap-5">
					<p class="text-sm text-[#525252]">
						Post:
						<strong>{{ fixedPost?.role }}</strong>
						— {{ fixedPost?.organization?.name }}
					</p>

					<cv-dropdown
						:model-value="membership.memberType ?? ''"
						label="Member Type*"
						placeholder="Select member type"
						@change="(event: string) => handleMemberTypeChange(event)"
					>
						<cv-dropdown-item
							v-for="{ value, label } in memberTypeOptions"
							:key="value"
							:value="value"
							>{{ label }}</cv-dropdown-item
						>
					</cv-dropdown>
				</div>

				<template v-else>
					<div class="flex justify-between gap-5">
						<div class="relative w-1/2">
							<cv-combo-box
								v-model="membership.post.organization.classification"
								title="Organization Classification*"
								:options="organizationClassification"
								item-value-key="value"
								item-text-key="label"
								auto-filter
								auto-highlight
								@change="(event: string) => onClassificationChange(event)"
							/>
						</div>

						<div class="relative w-1/2">
							<cv-combo-box
								:key="membership.post.organization.classification"
								v-model="membership.post.organization.id"
								title="Organization Name*"
								:options="
									getOrganizationOptions(
										membership.post.organization.classification,
									)
								"
								:disabled="!membership.post.organization.classification"
								item-value-key="value"
								item-text-key="label"
								auto-filter
								auto-highlight
								@change="(event: string) => handleOrgNameChange(event)"
							/>
						</div>
					</div>
				</template>

				<div class="flex w-full gap-5">
					<div class="w-1/2">
						<template v-if="variant === 'post-fixed'">
							<cv-combo-box
								v-if="membership.memberType === 'Person'"
								:model-value="membership.member?.id ?? ''"
								title="Person*"
								:options="peopleOptions ?? []"
								item-value-key="value"
								item-text-key="label"
								auto-filter
								auto-highlight
								@change="(event: string) => handlePersonChange(event)"
							/>

							<cv-combo-box
								v-else-if="membership.memberType === 'Organization'"
								:model-value="membership.member?.id ?? ''"
								title="Organization*"
								:options="organizationOptions ?? []"
								item-value-key="value"
								item-text-key="label"
								auto-filter
								auto-highlight
								@change="(event: string) => handleOrgMemberChange(event)"
							/>
						</template>

						<cv-combo-box
							v-else
							:key="membership.post.organization.id"
							v-model="membership.post.id"
							:class="{ 'post-combo-box--creating': createPostOption }"
							:options="postOptions"
							title="Post*"
							:disabled="!membership.post.organization.id"
							item-value-key="value"
							item-text-key="label"
							auto-filter
							auto-highlight
							@filter="(text?: string) => (typedRole = text ?? '')"
							@change="(event: string) => handleRoleInput(event)"
						/>
					</div>

					<div class="flex w-1/2 flex-col gap-3">
						<template v-for="field in dateFields" :key="field.key">
							<cv-radio-group v-if="field.key === 'end'">
								<cv-radio-button
									v-for="{ label, value } in membershipStatusOptions"
									:key="value"
									v-model="membershipStatus"
									name="membership-status"
									:label="label"
									:value="value"
								/>
							</cv-radio-group>
							<div v-if="field.key === 'start' || !isCurrent" class="relative">
								<FormDatePicker
									v-model="modalDate[field.key]"
									:label="field.label"
									:disabled="unknownDate[field.key]"
									class="membership-datepicker"
									clearable
								/>
								<div class="absolute right-0 top-0 flex items-center gap-2">
									<cv-toggle
										:model-value="unknownDate[field.key]"
										:label="field.unknownLabel"
										value="unknown"
										class="unknown-date-toggle"
										:form-item="false"
										small
										hide-label
										@update:model-value="
											(unknown: boolean) => setUnknownDate(field.key, unknown)
										"
									/>
									<span
										class="cursor-pointer text-xs text-[#525252]"
										aria-hidden="true"
										@click="setUnknownDate(field.key, !unknownDate[field.key])"
									>
										ไม่ทราบวันที่
									</span>
								</div>
							</div>
						</template>
					</div>
				</div>

				<template
					v-if="
						variant === 'member-fixed' &&
						memberType === 'Person' &&
						resolvedClassification ===
							enumOrganizationType.HOUSE_OF_REPRESENTATIVE
					"
				>
					<h4 class="font-normal">Representative Details</h4>

					<cv-radio-group legend-text="Label">
						<cv-radio-button
							v-for="label in Object.values(RepresentativeLabel)"
							:key="label"
							v-model="membership.label"
							name="representative-label"
							:label="label"
							:value="label"
						/>
					</cv-radio-group>

					<div
						v-if="membership.label === RepresentativeLabel.District"
						class="flex w-full gap-5"
					>
						<div class="w-1/2">
							<cv-text-input v-model="membership.province" label="Province" />
						</div>

						<div class="flex w-1/2 gap-5">
							<cv-text-input
								v-model.number="membership.district_number"
								label="District Number"
								type="number"
							/>
						</div>
					</div>

					<div
						v-if="membership.label === RepresentativeLabel.Partylist"
						class="flex w-1/2 gap-5"
					>
						<cv-text-input
							v-model.number="membership.list_number"
							label="List Number"
							type="number"
						/>
					</div>
				</template>

				<template
					v-else-if="
						variant === 'member-fixed' &&
						memberType === 'Person' &&
						resolvedClassification === enumOrganizationType.HOUSE_OF_SENATE
					"
				>
					<h4 class="font-normal">Senates Details</h4>

					<div class="flex w-1/2 gap-5">
						<cv-text-input
							v-model="membership.label"
							label="Label"
							helper-text="ประเภทที่ถูกแบ่ง เช่น วิธีการจัดตั้งหรือกลุ่มอาชีพของ สว."
						/>
					</div>
				</template>

				<h4 class="font-normal">References</h4>

				<FormLinks
					:links="membership?.links ?? []"
					@update:links="
						(val) => {
							if (membership) {
								membership.links = val.map((l) => ({
									...l,
									id: l.id || genId(),
								}));
							}
						}
					"
				/>
			</div>
		</template>

		<template #secondary-button> Cancel </template>
		<template #primary-button>
			{{ mode == 'add' ? 'Add' : 'Save' }}
		</template>
	</cv-modal>
</template>

<style scoped>
:deep(.membership-datepicker .bx--date-picker),
:deep(.membership-datepicker .bx--date-picker-container),
:deep(.membership-datepicker .bx--date-picker__input) {
	width: 100% !important;
}

:deep(.unknown-date-toggle .bx--toggle__switch) {
	margin-top: 0;
}

:deep(.unknown-date-toggle .bx--toggle__text--off),
:deep(.unknown-date-toggle .bx--toggle__text--on) {
	display: none;
}

:deep(
	.post-combo-box--creating
		.bx--list-box__menu-item:last-child
		.bx--list-box__menu-item__option::before
) {
	content: 'สร้าง Post ใหม่: ';
	color: #8d8d8d;
}
</style>

<style>
.membership-modal .bx--modal-container {
	background-color: white !important;
}
</style>
