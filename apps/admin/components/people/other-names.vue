<script setup lang="ts">
import { Add16, Renew16, TrashCan16, Undo16 } from '@carbon/icons-vue';
import type { OtherName } from '~/utils/other-names';
import type { PeopleDetailProps } from './detail.vue';

const person = defineModel<PeopleDetailProps>({ required: true });

const names = ref<OtherName[]>([...(person.value.other_names ?? [])]);
const deleted = ref(new Set<OtherName>());

watch(
	[names, deleted],
	() => {
		person.value.other_names = names.value.filter(
			(name) => !deleted.value.has(name),
		);
	},
	{ deep: true },
);

const addName = () => {
	names.value = [
		...names.value,
		{
			id: '',
			firstname: '',
			middlename: null,
			lastname: '',
			description: null,
		},
	];
};

const setAsCurrent = (name: OtherName) => {
	const { firstname, middlename, lastname } = person.value;

	person.value.firstname = name.firstname;
	person.value.middlename = name.middlename;
	person.value.lastname = name.lastname;

	names.value = [
		...names.value.filter((n) => n !== name),
		{
			id: '',
			firstname: firstname ?? '',
			middlename: middlename ?? null,
			lastname: lastname ?? '',
			description: null,
		},
	];
};
</script>

<template>
	<div
		v-for="(name, i) in names"
		:key="name.id || i"
		class="flex flex-col gap-3 bg-[#F4F4F4] p-4"
		:class="{ 'line-through [&_input]:line-through': deleted.has(name) }"
	>
		<div class="flex items-center justify-between">
			<div class="flex items-center gap-4">
				<h6>Other Names {{ i + 1 }}</h6>
				<cv-button
					v-if="!deleted.has(name)"
					kind="ghost"
					size="small"
					:icon="Renew16"
					:disabled="!name.firstname || !name.lastname"
					@click="setAsCurrent(name)"
				>
					Set as current
				</cv-button>
			</div>
			<cv-button
				v-if="deleted.has(name)"
				kind="ghost"
				size="small"
				:icon="Undo16"
				@click="deleted.delete(name)"
			>
				Undo
			</cv-button>
			<cv-button
				v-else
				kind="danger--ghost"
				size="small"
				:icon="TrashCan16"
				@click="deleted.add(name)"
			>
				Delete
			</cv-button>
		</div>
		<div class="flex gap-6">
			<cv-text-input
				v-model="name.firstname"
				label="Firstname (Thai)*"
				placeholder=""
				light
				:readonly="deleted.has(name)"
			/>
			<cv-text-input
				v-model="name.middlename"
				label="Middlename (Thai)"
				placeholder=""
				light
				:readonly="deleted.has(name)"
			/>
			<cv-text-input
				v-model="name.lastname"
				label="Lastname (Thai)*"
				placeholder=""
				light
				:readonly="deleted.has(name)"
			/>
		</div>
		<cv-text-input
			v-model="name.description"
			label="Description"
			placeholder="อธิบายที่มาที่ไปของชื่อนี้"
			light
			:readonly="deleted.has(name)"
		/>
	</div>
	<cv-button kind="tertiary" :icon="Add16" class="w-fit" @click="addName">
		Add Other Name
	</cv-button>
</template>
