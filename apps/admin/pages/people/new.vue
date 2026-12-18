<script lang="ts" setup>
import { Add16 } from '@carbon/icons-vue';
import { enumPublishStatus } from '@politigraph/graphql/genql';
import { PeopleDetail } from '#components';
import type { PeopleDetailProps } from '~/components/people/detail.vue';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'New Person | Politigraph Admin',
});

const emptyPerson: PeopleDetailProps = {
	id: '',
	name: '',
	prefix: '',
	firstname: '',
	middlename: '',
	lastname: '',
	firstname_en: '',
	middlename_en: '',
	lastname_en: '',
	gender: null,
	birth_date: null,
	educations: '',
	previous_occupations: '',
	image: '',
	links: [],
	other_names: [],
};

const peopleDetailData = ref<PeopleDetailProps>(structuredClone(emptyPerson));

const router = useRouter();
const graphqlClient = useGraphqlClient();
const toast = useToastNotification();

const { previewImage, setImageBlob, uploadImage } = useImageUpload();

const isCreated = ref(false);
const isDirty = computed(
	() =>
		!isCreated.value &&
		(!!previewImage.value ||
			hasChanges(
				changedSets(
					emptyPerson,
					peopleDetailData.value,
					Object.keys(emptyPerson) as (keyof PeopleDetailProps)[],
				),
			)),
);

const { isSaving, guardSave } = useSaveGuard(toast, () => isDirty.value);

const personName = computed(
	() =>
		[
			peopleDetailData.value.firstname,
			peopleDetailData.value.middlename,
			peopleDetailData.value.lastname,
		]
			.filter(Boolean)
			.join(' ') || 'New Person',
);

const savePeople = async () => {
	const mandatoryFields = [
		{ value: peopleDetailData.value.prefix, name: 'Prefix' },
		{ value: peopleDetailData.value.firstname, name: 'Firstname' },
		{ value: peopleDetailData.value.lastname, name: 'Lastname' },
	];

	const emptyFields = [
		...mandatoryFields.filter((f) => !f.value?.trim()).map((f) => f.name),
		...(hasIncompleteOtherName(peopleDetailData.value.other_names ?? [])
			? [OTHER_NAME_REQUIRED_FIELDS]
			: []),
	];

	if (emptyFields.length > 0) {
		toast.show({
			kind: 'warning',
			title: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
			subTitle: `กรุณากรอก: ${emptyFields.join(', ')}`,
		});
		return;
	}

	try {
		const { firstname, middlename, lastname } = peopleDetailData.value;

		const imageUrl = await uploadImage(
			middlename
				? `${firstname}-${middlename}-${lastname}`
				: `${firstname}-${lastname}`,
			'people',
		);

		if (imageUrl) {
			peopleDetailData.value.image = imageUrl;
		}
	} catch {
		toast.show({
			kind: 'warning',
			title: 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ',
		});
		return;
	}

	const createPeopleResult = await graphqlClient.mutation({
		createPeople: {
			__args: {
				input: [
					{
						prefix: peopleDetailData.value.prefix || '',
						firstname: peopleDetailData.value.firstname || '',
						middlename: peopleDetailData.value.middlename,
						lastname: peopleDetailData.value.lastname || '',
						firstname_en: peopleDetailData.value.firstname_en,
						middlename_en: peopleDetailData.value.middlename_en,
						lastname_en: peopleDetailData.value.lastname_en,
						gender: peopleDetailData.value.gender,
						birth_date: peopleDetailData.value.birth_date,
						educations: peopleDetailData.value.educations,
						previous_occupations: peopleDetailData.value.previous_occupations,
						image: peopleDetailData.value.image || null,
						publish_status: enumPublishStatus.UNPUBLISHED,
						links: {
							create: (peopleDetailData.value.links || []).map(
								({ note, url }) => ({ node: { note, url } }),
							),
						},
						other_names: {
							AlternatePersonName: {
								create: diffOtherNames(
									[],
									peopleDetailData.value.other_names ?? [],
								).create,
							},
						},
					},
				],
			},
			people: { id: true },
		},
	});

	const newPersonId = createPeopleResult.createPeople?.people?.[0]?.id;
	if (!newPersonId) throw new Error('Failed to create person');

	isCreated.value = true;
	toast.show({
		kind: 'success',
		title: 'บุคคลใหม่ถูกสร้างเรียบร้อยแล้ว',
	});
	router.replace(`/people/${newPersonId}`);
};
</script>

<template>
	<FeedbackToast :notification="toast.notification" @close="toast.hide" />

	<UiDatasetPage
		:breadcrumbs="[
			{ label: 'People', href: '/admin/people' },
			{ label: 'New' },
		]"
	>
		<template #header>
			<UiEntityHeader
				:title="personName"
				save-label="Create"
				:save-icon="Add16"
				:is-save-disabled="isSaving"
				:is-unchanged="!isDirty"
				@save="guardSave(savePeople)"
			/>
		</template>
		<div class="flex flex-col items-start gap-4 md:flex-row">
			<div class="flex-1">
				<PeopleDetail
					v-model="peopleDetailData"
					:preview-image="previewImage"
					@crop="setImageBlob"
				/>
			</div>
			<div class="flex flex-1 flex-col space-y-4 bg-white p-4">
				<h4 class="mb-1 pt-2">Membership</h4>
				<p class="text-sm text-neutral-600">การเป็นสมาชิกในองค์กรต่างๆ</p>
				<p class="py-12 text-center text-sm">
					ต้องสร้างบุคคลใหม่ให้เสร็จเรียบร้อยก่อนถึงจะสามารถเพิ่มการเป็นสมาชิกได้
				</p>
			</div>
		</div>
	</UiDatasetPage>
</template>
