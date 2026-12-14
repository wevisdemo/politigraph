<script setup lang="ts">
import type {
	PublishStatus,
	VoteEventUpdateInput,
} from '@politigraph/graphql/genql';
import { useForm } from '@tanstack/vue-form';
import { voteEventTypes } from '~/constants/vote-event';
import { voteIssueCopy } from '~/constants/votes';
import { withStartDate } from '~/utils/date';
import type { UpdateFields } from '~/utils/update-input';
import { getVoteEventNotices, validateVotes } from '~/utils/votes';
import { diff } from 'radash';

definePageMeta({
	layout: 'admin-layout',
});

const route = useRoute();
const graphqlClient = useGraphqlClient();

const successToast = useToastNotification();
const { isSaving, guardSave } = useSaveGuard(successToast, () => isDirty.value);

const { data: voteEventData, refresh: refreshVoteEvent } =
	await useLazyAsyncData(`vote-event-detail-${route.params.id}`, async () => {
		const { voteEvents } = await graphqlClient.query({
			voteEvents: {
				__args: {
					limit: 20,
					offset: 0,
					where: {
						id: { eq: route.params.id as string },
					},
				},
				id: true,
				title: true,
				nickname: true,
				start_date: true,
				end_date: true,
				result: true,
				description: true,
				publish_status: true,
				classification: true,
				organizations: {
					id: true,
					name: true,
				},
				links: {
					id: true,
					note: true,
					url: true,
					__args: {
						sort: [{ note: 'ASC' }],
					},
				},
				disagree_count: true,
				agree_count: true,
				abstain_count: true,
				novote_count: true,
				votes: {
					id: true,
					vote_order: true,
					voter_name_raw: true,
					voter_affiliation_raw: true,
					option: true,
					badge_number: true,
					voter: {
						id: true,
						name: true,
					},
					voter_affiliation: {
						id: true,
						name: true,
					},
				},
			},
		});
		return voteEvents[0] ?? throwNotFound('Vote event');
	});

useHead({
	title: computed(
		() => `${voteEventData.value?.title || 'Vote Event'} | Politigraph Admin`,
	),
});

const defaultValues = reactive({
	title: computed(() => voteEventData?.value?.title),
	nickname: computed(() => voteEventData?.value?.nickname),
	classification: computed(() => voteEventData?.value?.classification),
	start_date: computed(() => voteEventData?.value?.start_date),
	end_date: computed(() => voteEventData?.value?.end_date),
	result: computed(() => voteEventData?.value?.result),
	description: computed(() => voteEventData?.value?.description),

	agree_count: computed(() => voteEventData?.value?.agree_count ?? 0),
	abstain_count: computed(() => voteEventData?.value?.abstain_count ?? 0),
	novote_count: computed(() => voteEventData?.value?.novote_count ?? 0),
	disagree_count: computed(() => voteEventData?.value?.disagree_count ?? 0),

	organizations: computed(() =>
		voteEventData?.value?.organizations.map((d) => d.id),
	),
	links: computed(() => voteEventData?.value?.links || []),
	publish_status: computed(() => voteEventData?.value?.publish_status),
});

const voteEventFields = [
	'title',
	'nickname',
	'classification',
	'start_date',
	'end_date',
	'result',
	'description',
	'disagree_count',
	'agree_count',
	'abstain_count',
	'novote_count',
	'publish_status',
] as const satisfies UpdateFields<VoteEventUpdateInput>;

function getVoteEventChanges(value: typeof defaultValues) {
	const previousOrganizations = defaultValues.organizations;
	const nextOrganizations = value.organizations;
	const links = diffLinks(defaultValues.links, value.links);

	return {
		links,
		update: {
			...changedSets(
				defaultValues,
				{
					...value,
					classification: value.classification || null,
					disagree_count: Number(value.disagree_count),
					agree_count: Number(value.agree_count),
					abstain_count: Number(value.abstain_count),
					novote_count: Number(value.novote_count),
					publish_status: (voteValidationResult.value?.errors.length
						? 'ERROR'
						: value.publish_status === 'PUBLISHED'
							? 'PUBLISHED'
							: 'UNPUBLISHED') as PublishStatus,
				},
				voteEventFields,
			),
			organizations:
				previousOrganizations && nextOrganizations
					? relationUpdate(
							diff(nextOrganizations, previousOrganizations),
							diff(previousOrganizations, nextOrganizations),
						)
					: undefined,
			links: linksUpdate(links),
		},
	};
}

const voteEventFormInput = useForm({
	defaultValues,
	onSubmit: async ({ value }) => {
		const { update: voteEventUpdate, links } = getVoteEventChanges(value);

		if (hasChanges(voteEventUpdate)) {
			await graphqlClient.mutation({
				updateVoteEvents: {
					__args: {
						where: { id: { eq: route.params.id as string } },
						update: voteEventUpdate,
					},
					voteEvents: { id: true },
				},
			});
		}

		await Promise.all(updateLinkMutations(graphqlClient, links.updates));

		successToast.show({
			kind: 'success',
			title: 'ข้อมูลถูกบันทึกเรียบร้อย',
		});
		refreshVoteEvent();
	},
});

const handleStartDateChange = (value: string | null | undefined) => {
	const { start_date, end_date } = withStartDate(
		{
			start_date: voteEventFormInput.getFieldValue('start_date'),
			end_date: voteEventFormInput.getFieldValue('end_date'),
		},
		value ?? null,
	);
	voteEventFormInput.setFieldValue('start_date', start_date);
	voteEventFormInput.setFieldValue('end_date', end_date);
};

const { data: OrganizationList } = await useAsyncData(
	'vote-event-detail-organizations',
	async () => {
		const { organizations } = await graphqlClient.query({
			organizations: {
				__args: {
					where: {
						classification: {
							in: ['HOUSE_OF_SENATE', 'HOUSE_OF_REPRESENTATIVE'],
						},
					},
				},
				id: true,
				name: true,
				classification: true,
			},
		});
		return organizations ?? [];
	},
	{ lazy: true },
);

const voteEventFormStore = voteEventFormInput.useStore();

const voteValidationResult = computed(
	() =>
		voteEventData.value &&
		voteEventFormStore.value &&
		validateVotes({
			...voteEventFormStore.value.values,
			votes: voteEventData.value?.votes,
		}),
);

const voteEventNotices = computed(() =>
	voteEventData.value
		? getVoteEventNotices({
				result: voteEventFormStore.value.values.result ?? null,
				publish_status: voteEventData.value.publish_status,
			})
		: [],
);

// publish_status is left out: saving may recompute it from validation even when nothing was edited
const isDirty = computed(() => {
	const { update, links } = getVoteEventChanges(
		voteEventFormStore.value.values,
	);
	return (
		hasChanges({ ...update, publish_status: undefined }) ||
		links.updates.length > 0
	);
});

const pendingDeletions = computed(() => [
	{
		label: 'link',
		count: getVoteEventChanges(voteEventFormStore.value.values).links.deleteIds
			.length,
	},
]);

const togglePublishStatus = usePublishToggle({
	entity: 'VoteEvent',
	getTarget: () => voteEventData.value,
	toast: successToast,
	refresh: refreshVoteEvent,
});
</script>

<template>
	<UiDatasetPage
		:breadcrumbs="[
			{ label: 'Vote Events', href: '/admin/vote-events' },
			{ label: voteEventData?.title },
		]"
	>
		<template #header>
			<voteEventFormInput.Subscribe>
				<template #default="{ canSubmit }">
					<UiEntityHeader
						entity="voteEvent"
						:entity-id="route.params.id as string"
						:title="voteEventData?.title"
						:publish-status="voteEventData?.publish_status"
						:original-document-url="
							voteEventData?.links.find(
								(link) => link.note === 'ใบประมวลผลการลงมติ',
							)?.url
						"
						:is-publishing-disabled="!!voteValidationResult?.errors.length"
						:is-save-disabled="!canSubmit || isSaving"
						:is-unchanged="!isDirty"
						:pending-deletions
						hide-unpublished-notice
						@toggle-publish-status="guardSave(togglePublishStatus)"
						@save="guardSave(voteEventFormInput.handleSubmit)"
					>
						<VoteEventHowToLink />
					</UiEntityHeader>
				</template>
			</voteEventFormInput.Subscribe>
		</template>

		<cv-inline-notification
			v-if="
				voteValidationResult &&
				(voteValidationResult.errors.length ||
					voteValidationResult.warnings.length)
			"
			class="mb-2 mt-0 pr-2"
			low-contrast
			hide-close-button
			:kind="voteValidationResult.errors.length ? 'error' : 'warning'"
			title="Vote data needs review"
			:sub-title="
				voteValidationResult.errors.length
					? 'มตินี้จะยังไม่สามารถกดปุ่ม Publish ได้จนกว่าจะแก้ไข ERROR ทั้งหมด'
					: undefined
			"
			action-label="Review"
			@action="$router.push(`./${voteEventData?.id}/votes`)"
		/>
		<cv-inline-notification
			v-for="{ type } in voteEventNotices"
			:key="type"
			class="mb-2 mt-0 pr-2"
			low-contrast
			hide-close-button
			kind="warning"
			:title="voteIssueCopy[type].title"
			:sub-title="voteIssueCopy[type].description"
		/>

		<form
			@submit="
				(e: SubmitEvent) => {
					e.preventDefault();
					e.stopPropagation();
				}
			"
		>
			<div class="mt-4 flex flex-col items-start gap-6 md:flex-row">
				<div class="basis-2/4 bg-white p-4">
					<div class="flex flex-col gap-6">
						<div class="flex flex-col gap-1">
							<h4>Vote Events Details</h4>
							<UiEntityId :id="voteEventData?.id" />
						</div>
						<template v-if="!voteEventData">
							<cv-number-input-skeleton v-for="i in 9" :key="i" />
						</template>
						<template v-else>
							<voteEventFormInput.Field name="title">
								<template #default="{ field }">
									<cv-text-input
										label="Title"
										:name="field.name"
										invalid-message=""
										:model-value="field.state.value"
										@update:model-value="field.handleChange"
									/>
								</template>
							</voteEventFormInput.Field>
							<voteEventFormInput.Field name="nickname">
								<template #default="{ field }">
									<cv-text-input
										label="Nickname"
										:name="field.name"
										:model-value="field.state.value"
										@update:model-value="field.handleChange"
									/>
								</template>
							</voteEventFormInput.Field>
							<voteEventFormInput.Field name="classification">
								<template #default="{ field }">
									<cv-select
										label="Classification"
										:model-value="field.state.value"
										@update:model-value="field.handleChange"
									>
										<cv-select-option :value="null" />
										<cv-select-option
											v-for="type in voteEventTypes"
											:key="type.value"
											:value="type.value"
										>
											{{ type.label }}
										</cv-select-option>
									</cv-select>
								</template>
							</voteEventFormInput.Field>
							<div class="flex flex-row gap-5">
								<voteEventFormInput.Field name="start_date">
									<template #default="{ field }">
										<FormDatePicker
											label="Start Date"
											:model-value="field.state.value"
											@update:model-value="handleStartDateChange"
										/>
									</template>
								</voteEventFormInput.Field>
								<voteEventFormInput.Field name="end_date">
									<template #default="{ field }">
										<FormDatePicker
											label="End Date"
											:model-value="field.state.value"
											@update:model-value="field.handleChange"
										/>
									</template>
								</voteEventFormInput.Field>
							</div>
							<voteEventFormInput.Field
								v-if="OrganizationList"
								name="organizations"
							>
								<template #default="{ field }">
									<cv-multi-select
										title="Involving Assemblies"
										:label="
											field.state.value
												?.map(
													(id) =>
														OrganizationList?.find((org) => org.id === id)
															?.name,
												)
												.join(', ')
										"
										:options="
											OrganizationList.map((d) => ({
												label: d.name,
												value: d.id,
											}))
										"
										:model-value="field.state.value"
										@update:model-value="field.handleChange"
									/>
								</template>
							</voteEventFormInput.Field>
							<voteEventFormInput.Field name="description">
								<template #default="{ field }">
									<cv-text-area
										label="Description"
										class="min-h-48"
										placeholder=""
										:model-value="field.state.value"
										@update:model-value="field.handleChange"
									/>
								</template>
							</voteEventFormInput.Field>
							<div>
								<p class="font-bold">Related Links</p>

								<div class="opacity-50">
									สำหรับช่อง Notes ให้ใส่ชนิดเอกสาร เช่น "ใบประมวลผลการลงมติ" หรือ
									"ระบบฐานข้อมูลรายงานและบันทึกการประชุม"
								</div>
							</div>
							<voteEventFormInput.Field name="links">
								<template #default="{ field }">
									<FormLinks
										:key="defaultValues.links.map(({ id }) => id).join()"
										v-model:links="field.state.value"
										@update:links="field.handleChange"
									/>
								</template>
							</voteEventFormInput.Field>
						</template>
					</div>
				</div>

				<div class="flex basis-2/4 flex-col gap-6">
					<div class="flex flex-col gap-8 bg-white p-4">
						<div class="flex flex-col gap-1">
							<h4>Vote Summary (Original)</h4>
							<p class="text-xs opacity-70">
								ข้อมูลสรุปผลคะแนนที่ OCR จากหัวเอกสารบันทึกผลการลงมติ
								โดยระบบจะใช้ผลคะแนนนี้ในการตรวจสอบข้อมูลการลงมติ (Votes)
								ว่าถูกต้องตรงกันหรือไม่
							</p>
						</div>

						<div v-if="!voteEventData" class="grid grid-cols-2 gap-2">
							<cv-button-skeleton v-for="i in 4" :key="i" size="field" />
						</div>

						<div v-else class="grid grid-cols-2 gap-x-12 gap-y-4">
							<div class="flex flex-row items-center gap-4">
								<div class="basis-1/2">เห็นด้วย</div>
								<voteEventFormInput.Field name="agree_count">
									<template #default="{ field }">
										<cv-number-input
											placeholder=""
											:model-value="field.state.value"
											type="number"
											@update:model-value="field.handleChange"
										/>
									</template>
								</voteEventFormInput.Field>
							</div>

							<div class="flex flex-row items-center gap-4">
								<div class="basis-1/2">ไม่เห็นด้วย</div>
								<voteEventFormInput.Field name="disagree_count">
									<template #default="{ field }">
										<cv-number-input
											placeholder=""
											:model-value="field.state.value"
											type="number"
											@update:model-value="field.handleChange"
										/>
									</template>
								</voteEventFormInput.Field>
							</div>

							<div class="flex flex-row items-center gap-4">
								<div class="basis-1/2">งดออกเสียง</div>
								<voteEventFormInput.Field name="abstain_count">
									<template #default="{ field }">
										<cv-number-input
											placeholder=""
											type="number"
											:model-value="field.state.value"
											@update:model-value="field.handleChange"
										/>
									</template>
								</voteEventFormInput.Field>
							</div>

							<div class="flex flex-row items-center gap-4">
								<div class="basis-1/2">ไม่ลงคะแนนเสียง</div>
								<voteEventFormInput.Field name="novote_count">
									<template #default="{ field }">
										<cv-number-input
											placeholder=""
											:model-value="field.state.value"
											type="number"
											@update:model-value="field.handleChange"
										/>
									</template>
								</voteEventFormInput.Field>
							</div>
						</div>

						<voteEventFormInput.Field v-if="voteEventData" name="result">
							<template #default="{ field }">
								<VoteEventResultSelect
									class="max-w-xs"
									:model-value="field.state.value"
									@update:model-value="field.handleChange"
								/>
							</template>
						</voteEventFormInput.Field>
					</div>
					<VoteEventCollection
						:vote-event-id="voteEventData?.id"
						:votes="voteEventData?.votes"
					/>
				</div>
			</div>
		</form>
	</UiDatasetPage>

	<FeedbackToast
		:notification="successToast.notification"
		@close="successToast.hide"
	/>
</template>
