<script setup lang="ts">
import { ChevronDown16 } from '@carbon/icons-vue';

export type FilterOption = {
	label: string;
	value: string;
	helperText?: string;
	class?: string;
	icon?: 'success' | 'warning' | 'error';
	children?: { label: string; value: string }[];
};

const props = defineProps<{
	type: 'radio' | 'multi-select';
	label: string;
	name: string;
	options: FilterOption[];
}>();

const model = defineModel<string | string[]>();

const radioOptions = computed<FilterOption[]>(() => [
	{ label: 'ทั้งหมด', value: 'ALL' },
	...props.options,
]);
</script>

<template>
	<cv-radio-group :legend-text="label" vertical>
		<template v-if="type === 'radio'">
			<template v-for="opt in radioOptions" :key="opt.value">
				<details v-if="opt.children" class="group mb-2" open>
					<summary
						class="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden"
						:class="opt.class"
					>
						<ChevronDown16 class="mt-0.5 -rotate-90 group-open:rotate-0" />
						<span>
							{{ opt.label }}
							<span v-if="opt.helperText" class="block text-xs">
								{{ opt.helperText }}
							</span>
						</span>
					</summary>
					<div class="flex flex-col items-start pl-7 pt-2">
						<cv-radio-button
							v-for="child in [
								{ label: 'ทั้งหมด', value: opt.value },
								...opt.children,
							]"
							:key="child.value"
							v-model="model"
							:name="name"
							:label="child.label"
							:value="child.value"
						/>
					</div>
				</details>
				<div v-else class="mb-2 flex flex-col items-start" :class="opt.class">
					<div class="flex items-center gap-2">
						<cv-radio-button
							v-model="model"
							:name="name"
							:label="opt.label"
							:value="opt.value"
						/>
						<UiStatusIcon v-if="opt.icon" :kind="opt.icon" />
					</div>
					<p
						v-if="opt.helperText"
						class="pl-6.5 text-xs"
						:class="opt.class ?? 'text-[#6F6F6F]'"
					>
						{{ opt.helperText }}
					</p>
				</div>
			</template>
		</template>

		<template v-else-if="type === 'multi-select'">
			<cv-checkbox
				v-for="opt in options"
				:key="opt.value"
				:label="opt.label"
				:checked="Array.isArray(model) ? model.includes(opt.value) : false"
				@change="
					(checked: boolean) => {
						if (!Array.isArray(model)) return;
						model = checked
							? [...model, opt.value]
							: model.filter((value) => value !== opt.value);
					}
				"
			/>
		</template>
	</cv-radio-group>
</template>
