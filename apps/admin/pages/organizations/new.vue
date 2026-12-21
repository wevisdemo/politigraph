<script lang="ts" setup>
import { Add16 } from '@carbon/icons-vue';
import { enumPublishStatus } from '@politigraph/graphql/genql';
import type { OrganizationDetailProps } from '~/components/organization/detail.vue';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'New Organization | Politigraph Admin',
});

const emptyOrganization: OrganizationDetailProps = {
	id: '',
	name: '',
	name_en: '',
	description: '',
	classification: 'POLITICAL_PARTY',
	founding_date: null,
	dissolution_date: null,
	color: null,
	image: null,
	links: [],
};

const organizationData = ref<OrganizationDetailProps | null>(
	structuredClone(emptyOrganization),
);
const parentIds = ref<string[]>([]);
const childIds = ref<string[]>([]);

const router = useRouter();
const graphqlClient = useGraphqlClient();
const toast = useToastNotification();

const { previewImage, setImageBlob, uploadImage, clearImage } =
	useImageUpload();

const { data: organizationOptions } = await useAsyncData(
	'new-organization-options',
	async () => {
		const { organizations } = await graphqlClient.query({
			organizations: {
				__args: { sort: [{ name: 'ASC' }] },
				id: true,
				name: true,
			},
		});

		return organizations.map((org) => ({ label: org.name, value: org.id }));
	},
	{ lazy: true },
);

const isCreated = ref(false);
const isDirty = computed(
	() =>
		!isCreated.value &&
		(!!previewImage.value ||
			parentIds.value.length > 0 ||
			childIds.value.length > 0 ||
			hasChanges(
				changedSets(
					emptyOrganization,
					organizationData.value ?? emptyOrganization,
					Object.keys(emptyOrganization) as (keyof OrganizationDetailProps)[],
				),
			)),
);

const { isSaving, guardSave } = useSaveGuard(toast, () => isDirty.value);

const createOrganization = async () => {
	const organization = organizationData.value;
	if (!organization) return;

	if (!organization.name.trim()) {
		toast.show({
			kind: 'warning',
			title: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
			subTitle: 'กรุณากรอก: Name',
		});
		return;
	}

	const id = toOrganizationId(organization.name, organization.classification);

	const { organizations: existing } = await graphqlClient.query({
		organizations: { __args: { where: { id: { eq: id } } }, id: true },
	});

	if (existing.length > 0) {
		toast.show({
			kind: 'warning',
			title: 'มีองค์กรนี้อยู่แล้ว',
			subTitle: `ID ${id} ถูกใช้แล้ว`,
		});
		return;
	}

	try {
		const imageUrl = await uploadImage(
			organization.name,
			`organizations/${getOrganizationTypePlural(organization.classification)}`,
		);

		if (imageUrl) {
			organization.image = imageUrl;
		}
	} catch {
		toast.show({
			kind: 'warning',
			title: 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ',
		});
		return;
	}

	await graphqlClient.mutation({
		createOrganizations: {
			__args: {
				input: [
					{
						id,
						name: organization.name.trim(),
						name_en: organization.name_en || null,
						description: organization.description || null,
						classification: organization.classification,
						founding_date: organization.founding_date,
						dissolution_date: organization.dissolution_date,
						color: organization.color,
						image: organization.image,
						publish_status: enumPublishStatus.UNPUBLISHED,
						links: {
							create: organization.links.map(({ note, url }) => ({
								node: { note, url },
							})),
						},
						parents: { connect: nodeIdsWhere(parentIds.value) },
						children: { connect: nodeIdsWhere(childIds.value) },
					},
				],
			},
			organizations: { id: true },
		},
	});

	clearImage();
	isCreated.value = true;
	toast.show({
		kind: 'success',
		title: 'องค์กรใหม่ถูกสร้างเรียบร้อยแล้ว',
	});
	router.replace(`/organizations/${id}`);
};
</script>

<template>
	<FeedbackToast :notification="toast.notification" @close="toast.hide" />

	<UiDatasetPage
		:breadcrumbs="[
			{ label: 'Organizations', href: '/admin/organizations' },
			{ label: 'New' },
		]"
	>
		<template #header>
			<UiEntityHeader
				:title="organizationData?.name || 'New Organization'"
				save-label="Create"
				:save-icon="Add16"
				:is-save-disabled="isSaving"
				:is-unchanged="!isDirty"
				@save="guardSave(createOrganization)"
			>
				<OrganizationHowToLink />
			</UiEntityHeader>
		</template>

		<div class="flex flex-col items-start gap-6 md:flex-row">
			<div class="basis-2/4 bg-white p-4">
				<OrganizationDetail
					v-model="organizationData"
					v-model:selected-parent-ids="parentIds"
					v-model:selected-child-ids="childIds"
					:organization-options="organizationOptions ?? null"
					:preview-image="previewImage"
					@crop="setImageBlob"
					@delete="
						() => {
							if (organizationData) organizationData.image = null;
							clearImage();
						}
					"
				/>
			</div>
			<div class="flex basis-2/4 flex-col space-y-4 bg-white p-4">
				<h4 class="mb-1 pt-2">Post Record</h4>
				<p class="text-sm text-neutral-600">ประวัติตำแหน่งในองค์กรทั้งหมด</p>
				<p class="py-12 text-center text-sm">
					ต้องสร้างองค์กรใหม่ให้เสร็จเรียบร้อยก่อนถึงจะสามารถเพิ่มตำแหน่งและการเป็นสมาชิกได้
				</p>
			</div>
		</div>
	</UiDatasetPage>
</template>
