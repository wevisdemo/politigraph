<script setup lang="ts">
import { Checkbox16, CheckboxCheckedFilled16 } from '@carbon/icons-vue';
import { closest } from 'fastest-levenshtein';

const props = defineProps<{
	visible: boolean;
	label: string;
	sameAs: string;
	howToUrl: string;
	rows: {
		id: string;
		vote_order?: string | null;
		badge_number?: string | null;
		raw: string;
	}[];
	options: { value: string; label: string }[];
	findPreferredValue?: (raw: string) => string | undefined;
}>();

defineEmits<{
	(e: 'cancel'): void;
	(e: 'submit', values: { voteId: string; value: string }[]): void;
}>();

const optionLabels = computed(() => props.options.map(({ label }) => label));

function suggest(raw: string) {
	const preferredValue = props.findPreferredValue?.(raw);
	return (
		props.options.find(({ value }) => value === preferredValue)?.label ??
		closest(raw, optionLabels.value)
	);
}

const dataTable = computed(() =>
	props.rows.map((row) => ({ ...row, suggestion: suggest(row.raw) })),
);

const selectedIds = ref<string[]>([]);

watchEffect(() => {
	if (props.visible) {
		selectAll();
	}
});

function selectAll() {
	selectedIds.value = dataTable.value.map((row) => row.id);
}

function getSubmitPayload() {
	return dataTable.value
		.filter((row) => selectedIds.value.includes(row.id))
		.map((row) => ({
			voteId: row.id,
			value: props.options.find(({ label }) => label === row.suggestion)!.value,
		}));
}
</script>

<template>
	<cv-modal
		:visible
		size="lg"
		auto-hide-off
		:primary-button-disabled="selectedIds.length === 0"
		@primary-click="$emit('submit', getSubmitPayload())"
		@secondary-click="$emit('cancel')"
		@modal-hide-request="$emit('cancel')"
	>
		<template #title> Review Suggested {{ label }} Corrections </template>
		<template #content>
			<div class="mb-4">
				<p class="font-bold">ขั้นตอนการตรวจ:</p>
				<ul class="list-disc pl-6">
					<li>
						ตรวจสอบว่า Unrecognized {{ label }} {{ sameAs }} Suggested
						{{ label }}
						ที่ควรจะเป็นหรือไม่
						<ul class="list-disc pl-6">
							<li>
								หากชื่อตรง ให้
								<CheckboxCheckedFilled16 class="inline" />
								<b>select</b> ไว้ตามเดิม
							</li>
							<li>
								หากเจอชื่อที่ไม่ตรง ให้
								<Checkbox16 class="inline" />
								<b>deselect</b> ชื่อนั้นและ
								<UiExternalLink :href="howToUrl">
									ดูวิธีรับมือกรณีชื่อไม่ตรงกับ Suggested {{ label }}
								</UiExternalLink>
							</li>
						</ul>
					</li>
					<li>เมื่อตรวจครบทุกรายชื่อแล้ว ให้กดปุ่ม Replace selections</li>
				</ul>
			</div>
			<cv-data-table>
				<template #headings>
					<cv-data-table-heading>
						<cv-checkbox
							label="Select all"
							hide-label
							:checked="
								dataTable.length > 0 && selectedIds.length === dataTable.length
							"
							@change="
								(value: boolean) => {
									if (value) {
										selectAll();
									} else {
										selectedIds = [];
									}
								}
							"
						/>
					</cv-data-table-heading>
					<cv-data-table-heading heading="ลำดับที่" />
					<cv-data-table-heading heading="เลขที่บัตร" />
					<cv-data-table-heading :heading="`Unrecognized ${label}`" />
					<cv-data-table-heading heading="Suggested Correction" />
				</template>
				<template #data>
					<cv-data-table-row
						v-for="row in dataTable"
						:key="row.id"
						:value="row.id"
						:class="
							selectedIds.includes(row.id)
								? '[&>td]:bg-[#e8e8e8]'
								: '[&>td]:bg-[#fff]'
						"
					>
						<cv-data-table-cell>
							<cv-checkbox
								:label="row.suggestion"
								hide-label
								:checked="selectedIds.includes(row.id)"
								@change="
									(value: boolean) => {
										selectedIds = value
											? [...selectedIds, row.id]
											: selectedIds.filter((id) => id !== row.id);
									}
								"
							/>
						</cv-data-table-cell>
						<cv-data-table-cell>{{ row.vote_order }}</cv-data-table-cell>
						<cv-data-table-cell>{{ row.badge_number }}</cv-data-table-cell>
						<cv-data-table-cell class="text-[#DA1E28]">
							{{ row.raw }}
						</cv-data-table-cell>
						<cv-data-table-cell>{{ row.suggestion }}</cv-data-table-cell>
					</cv-data-table-row>
				</template>
			</cv-data-table>
		</template>
		<template #secondary-button> Cancel </template>
		<template #primary-button>
			Replace {{ selectedIds.length }} selections
		</template>
	</cv-modal>
</template>
