<script lang="ts" setup>
import {
	enumOrganizationType,
	type Link,
	type Membership,
	type Person,
	type PersonUpdateInput,
} from '@politigraph/graphql/genql';
import { PeopleDetail } from '#components';
import type { MembershipProp } from '~/types/membership';
import type { OtherName } from '~/utils/other-names';
import type { UpdateFields } from '~/utils/update-input';

definePageMeta({
	layout: 'admin-layout',
});

const route = useRoute();
const graphqlClient = useGraphqlClient();

const { previewImage, setImageBlob, uploadImage, clearImage } =
	useImageUpload();

const originalPerson = ref<Partial<Person>>();
const originalMemberships = ref<Partial<Membership>[] | null>(null);
const originalLinks = ref<Pick<Link, 'id' | 'note' | 'url'>[]>([]);
const originalOtherNames = ref<OtherName[]>([]);
const detailVersion = ref(0);

const { data: peopleData, refresh: refreshPeopleDetail } =
	await useLazyAsyncData(`people-detail-${route.params.id}`, async () => {
		const { people } = await graphqlClient.query({
			people: {
				__args: {
					where: { id: { eq: route.params.id as string } },
				},
				id: true,
				name: true,
				name_en: true,
				prefix: true,
				firstname: true,
				middlename: true,
				lastname: true,
				firstname_en: true,
				middlename_en: true,
				lastname_en: true,
				gender: true,
				birth_date: true,
				educations: true,
				previous_occupations: true,
				publish_status: true,
				image: true,
				links: {
					id: true,
					url: true,
					note: true,
				},
				other_names: {
					on_AlternatePersonName: {
						id: true,
						firstname: true,
						middlename: true,
						lastname: true,
						description: true,
						created_at: true,
					},
				},
				memberships: {
					__args: {
						sort: [{ order: 'DESC' }],
					},
					id: true,
					start_date: true,
					end_date: true,
					is_current: true,
					order: true,
					post: {
						id: true,
						role: true,
						organization: {
							id: true,
							name: true,
							classification: true,
						},
					},
					district_number: true,
					label: true,
					province: true,
					list_number: true,
					links: {
						id: true,
						url: true,
						note: true,
					},
				},
			},
		});
		const person = people[0] ?? throwNotFound('Person');
		originalPerson.value = JSON.parse(JSON.stringify(person));
		originalMemberships.value = JSON.parse(JSON.stringify(person.memberships));

		originalLinks.value = JSON.parse(JSON.stringify(person.links));

		const otherNames = person.other_names
			.flatMap((name) => ('firstname' in name ? [name] : []))
			.toSorted((a, b) => a.created_at.localeCompare(b.created_at));
		originalOtherNames.value = JSON.parse(JSON.stringify(otherNames));

		return {
			...person,
			other_names: otherNames,
			memberships: person.memberships.map(withEditablePost),
		};
	});

useHead({
	title: computed(
		() => `${peopleData.value?.name || 'People'} | Politigraph Admin`,
	),
});

const editableMemberships = ref<MembershipProp[]>([]);

const memberId = computed(() => peopleData.value?.id);
const { buildMembershipMutations } = useMembershipMutations({
	memberType: 'Person',
	memberId,
	originalMemberships,
});

const personFields = [
	'prefix',
	'firstname',
	'middlename',
	'lastname',
	'firstname_en',
	'middlename_en',
	'lastname_en',
	'gender',
	'birth_date',
	'educations',
	'previous_occupations',
	'image',
] as const satisfies UpdateFields<PersonUpdateInput>;

const getPersonChanges = (person: NonNullable<typeof peopleData.value>) => {
	const links = diffLinks(originalLinks.value, person.links);
	const otherNames = diffOtherNames(
		originalOtherNames.value,
		person.other_names,
	);

	return {
		links,
		otherNames,
		update: {
			...changedSets(originalPerson.value, person, personFields),
			links: linksUpdate(links),
			other_names: otherNamesUpdate(otherNames),
		},
	};
};

const isDirty = computed(() => {
	if (!peopleData.value) return false;

	const { update, links } = getPersonChanges(peopleData.value);
	return (
		hasChanges(update) ||
		links.updates.length > 0 ||
		!!previewImage.value ||
		hasMembershipChanges(
			editableMemberships.value,
			originalMemberships.value ?? [],
		)
	);
});

const pendingDeletions = computed(() => {
	const person = peopleData.value;
	const changes = person && getPersonChanges(person);

	return [
		{
			label: 'membership',
			count: getDeletedMemberships(
				originalMemberships.value ?? [],
				editableMemberships.value,
			).length,
		},
		{ label: 'link', count: changes?.links.deleteIds.length ?? 0 },
		{
			label: 'other name',
			count: changes
				? originalOtherNames.value.filter(
						(name) =>
							changes.otherNames.deleteIds.includes(name.id) &&
							!isCurrentName(name, person),
					).length
				: 0,
		},
	];
});

const saveChanges = async () => {
	if (!peopleData.value) return;

	if (hasIncompleteOtherName(peopleData.value.other_names)) {
		toast.show({
			kind: 'warning',
			title: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
			subTitle: `กรุณากรอก: ${OTHER_NAME_REQUIRED_FIELDS}`,
		});
		return;
	}

	try {
		const { firstname, middlename, lastname } = peopleData.value;

		const imageUrl = await uploadImage(
			middlename
				? `${firstname}-${middlename}-${lastname}`
				: `${firstname}-${lastname}`,
			'people',
		);

		if (imageUrl) {
			peopleData.value.image = imageUrl;
		}
	} catch {
		toast.show({
			kind: 'warning',
			title: 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ',
		});
		return;
	}

	const { update: personUpdate, links } = getPersonChanges(peopleData.value);

	if (hasChanges(personUpdate)) {
		await graphqlClient.mutation({
			updatePeople: {
				__args: {
					where: { id: { eq: peopleData.value.id } },
					update: personUpdate,
				},
				people: {
					id: true,
				},
			},
		});
	}

	await Promise.all([
		...updateLinkMutations(graphqlClient, links.updates),
		...buildMembershipMutations(editableMemberships.value),
	]);
	clearImage();
	await refreshPeopleDetail();
	detailVersion.value++;
	toast.show({
		kind: 'success',
		title: 'ข้อมูลถูกบันทึกเรียบร้อย',
	});
};

const toast = useToastNotification();
const { isSaving, guardSave } = useSaveGuard(toast, () => isDirty.value);

const togglePublishStatus = usePublishToggle({
	entity: 'Person',
	getTarget: () => peopleData.value,
	toast,
	refresh: refreshPeopleDetail,
});

const { data: organizationsOptions } = useOrganizationsWithPostsOptions();

const classificationGroups = [
	{
		classification: enumOrganizationType.POLITICAL_PARTY,
		title: 'Political Party',
		description: 'พรรคการเมือง',
		organizationHeading: 'Party',
	},
	{
		classification: enumOrganizationType.CABINET,
		title: 'Cabinet',
		description: 'คณะรัฐมนตรี',
		organizationHeading: 'Cabinet',
	},
	{
		classification: enumOrganizationType.HOUSE_OF_REPRESENTATIVE,
		title: 'House of Representatives',
		description: 'สภาผู้แทนราษฎร',
		organizationHeading: 'Assembly',
	},
	{
		classification: enumOrganizationType.HOUSE_OF_SENATE,
		title: 'House of Senate',
		description: 'วุฒิสภา',
		organizationHeading: 'Assembly',
	},
	{
		classification: enumOrganizationType.PRIVATE_ORGANIZATION,
		title: 'Private Organization',
		description: 'หน่วยงานเอกชน',
		organizationHeading: 'Organization',
	},
].map((group) => ({
	...group,
	match: (m: MembershipProp) =>
		m.post.organization.classification === group.classification,
}));

const otherGroup = {
	classification: '',
	title: 'Other',
	description: 'องค์กรประเภทอื่น',
	organizationHeading: 'Organization',
	match: (m: MembershipProp) =>
		!classificationGroups.some(({ match }) => match(m)),
};

const membershipGroups = computed(() => {
	const hasRows = ({ match }: typeof otherGroup) =>
		editableMemberships.value.some(match);

	return [
		...classificationGroups.toSorted(
			(a, b) => Number(hasRows(b)) - Number(hasRows(a)),
		),
		...(hasRows(otherGroup) ? [otherGroup] : []),
	];
});

watch(
	() => peopleData.value?.memberships,
	(newVal) => {
		if (!newVal) return;
		editableMemberships.value = newVal;
	},
	{ immediate: true },
);
</script>

<template>
	<FeedbackToast :notification="toast.notification" @close="toast.hide" />

	<UiDatasetPage
		:breadcrumbs="[
			{ label: 'People', href: '/admin/people' },
			{ label: peopleData?.name },
		]"
	>
		<template #header>
			<UiEntityHeader
				entity="person"
				:entity-id="route.params.id as string"
				:title="peopleData?.name"
				:publish-status="peopleData?.publish_status"
				:is-save-disabled="isSaving"
				:is-unchanged="!isDirty"
				:pending-deletions
				@toggle-publish-status="guardSave(togglePublishStatus)"
				@save="guardSave(saveChanges)"
			>
				<PeopleHowToLink />
			</UiEntityHeader>
		</template>

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<PeopleDetail
				:key="detailVersion"
				v-model="peopleData"
				:preview-image="previewImage"
				@crop="setImageBlob"
				@delete="
					() => {
						if (!peopleData) return;
						peopleData.image = null;
						clearImage();
					}
				"
			/>
			<div v-if="peopleData" class="flex flex-col gap-6">
				<div>
					<h4 class="font-semibold">Membership Record</h4>
					<p class="text-sm">ประวัติการเป็นสมาชิกในองค์กรต่างๆ</p>
					<p class="text-xs text-[#525252]">
						*ตารางด้านล่างแสดงประวัติการเป็นสมาชิกที่เคยมีทั้งหมด ไม่ใช่เพียงสถานะปัจจุบัน
						หรือช่วงเวลาใดเวลาหนึ่ง
					</p>
				</div>
				<MembershipTable
					v-for="group in membershipGroups"
					:key="group.title"
					v-model:memberships="editableMemberships"
					:original-memberships="originalMemberships ?? []"
					:organizations-options="organizationsOptions"
					member-type="Person"
					:title="group.title"
					:helper-text="`${group.description} (เรียงจากใหม่ไปเก่า)`"
					:organization-heading="group.organizationHeading"
					:classification="group.classification"
					:match="group.match"
				/>
			</div>
		</div>
	</UiDatasetPage>
</template>
