<script setup lang="ts">
import { UserFilled32 } from '@carbon/icons-vue';
import { enumGender, type Gender, type Link } from '@politigraph/graphql/genql';
import { parseDate, serializeDate } from '~/utils/date';
import type { OtherName } from '~/utils/other-names';

const PORTRAIT_ZOOM = 0.7;
// vue-tsc bug: a static attribute containing "//" breaks the modelValue narrowing below it; inline it once vue-tsc type-checks that
const IMAGE_GUIDE_URL =
	'https://puwevis.notion.site/politigraphadmin#4378d904e0de802f9195ec3d67373c0e';

export interface PeopleDetailProps {
	id: string;
	name: string;
	name_en?: string | null;
	prefix?: string | null;
	firstname?: string | null;
	middlename?: string | null;
	lastname?: string | null;
	firstname_en?: string | null;
	middlename_en?: string | null;
	lastname_en?: string | null;
	gender?: Gender | null;
	birth_date?: string | null;
	educations?: string | null;
	previous_occupations?: string | null;
	image?: string | null;
	links?: Pick<Link, 'id' | 'url' | 'note'>[] | null;
	other_names?: OtherName[];
}

const modelValue = defineModel<PeopleDetailProps | null>();

defineProps<{
	previewImage?: string | null;
}>();

defineEmits<{
	(e: 'crop', blob: Blob): void;
	(e: 'delete'): void;
}>();

const birthDateLocal = ref<Date | string | null>(
	parseDate(modelValue.value?.birth_date ?? null),
);

watch(birthDateLocal, (val) => {
	if (!modelValue.value) return;
	modelValue.value.birth_date = serializeDate(val);
});

watch(
	() => modelValue.value?.birth_date,
	(val) => {
		birthDateLocal.value = parseDate(val ?? null);
	},
);

const genderOptions = Object.values(enumGender);
</script>

<template>
	<div class="h-fit space-y-4 bg-white p-4">
		<div class="flex flex-col gap-1 pt-2">
			<h4>Person Details</h4>
			<UiEntityId :id="modelValue?.id" />
		</div>
		<template v-if="!modelValue">
			<cv-number-input-skeleton v-for="i in 9" :key="i" />
		</template>
		<template v-else>
			<FormUploadedImageDisplay
				:image-url="previewImage || modelValue?.image"
				:placeholder-icon="UserFilled32"
				:cropper-size="
					({ imageSize }) => {
						if (imageSize.height === imageSize.width) {
							return { width: imageSize.width, height: imageSize.height };
						}
						const size = imageSize.width * PORTRAIT_ZOOM;
						return { width: size, height: size };
					}
				"
				:cropper-position="
					({ imageSize }) => {
						if (imageSize.height === imageSize.width) {
							const size = Math.min(imageSize.width, imageSize.height);
							return {
								left: (imageSize.width - size) / 2,
								top: (imageSize.height - size) / 2,
							};
						}
						const size = imageSize.width * PORTRAIT_ZOOM;
						return {
							left: (imageSize.width - size) / 2,
							top: imageSize.height * 0.1,
						};
					}
				"
				:guide-url="IMAGE_GUIDE_URL"
				@crop="$emit('crop', $event)"
				@delete="$emit('delete')"
			/>
			<h6>Name (Current)</h6>
			<cv-text-input
				v-model="modelValue.prefix"
				label="Prefix*"
				placeholder=""
				required
				class="w-72"
			/>
			<div class="flex gap-6">
				<cv-text-input
					v-model="modelValue.firstname"
					label="Firstname (Thai)*"
					placeholder=""
					required
				/>
				<cv-text-input
					v-model="modelValue.middlename"
					label="Middlename (Thai)"
					placeholder=""
				/>
				<cv-text-input
					v-model="modelValue.lastname"
					label="Lastname (Thai)*"
					placeholder=""
					required
				/>
			</div>
			<div class="flex gap-6">
				<cv-text-input
					v-model="modelValue.firstname_en"
					label="Firstname (Eng)"
					placeholder=""
					required
				/>
				<cv-text-input
					v-model="modelValue.middlename_en"
					label="Middlename (Eng)"
					placeholder=""
				/>
				<cv-text-input
					v-model="modelValue.lastname_en"
					label="Lastname (Eng)"
					placeholder=""
					required
				/>
			</div>
			<PeopleOtherNames v-if="modelValue.other_names" v-model="modelValue" />
			<cv-dropdown
				v-model="modelValue.gender"
				:placeholder="modelValue.gender"
				label="Sex"
				class="w-72"
			>
				<cv-dropdown-item
					v-for="item in genderOptions"
					:key="item"
					:value="item"
				>
					{{ item }}
				</cv-dropdown-item>
			</cv-dropdown>
			<FormDatePicker
				v-model="birthDateLocal"
				label="ฺBirthdate (yyyy/mm/dd)"
				placeholder=""
				clearable
			/>
			<cv-text-area
				v-model="modelValue.educations"
				label="Education"
				placeholder=""
				rows="6"
			/>
			<cv-text-area
				v-model="modelValue.previous_occupations"
				label="Previous Occupations"
				placeholder=""
				rows="6"
			/>
			<template v-if="modelValue && modelValue.links">
				<h6>Contact Link</h6>
				<FormLinks v-model:links="modelValue.links" />
			</template>
		</template>
	</div>
</template>
