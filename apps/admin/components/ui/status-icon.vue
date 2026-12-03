<script setup lang="ts">
import { CheckmarkFilled16, WarningFilled16 } from '@carbon/icons-vue';

const props = defineProps<{
	kind: 'success' | 'error' | 'warning' | 'unsaved';
	tooltip?: string;
}>();

const kindClass = {
	success: 'fill-success **:data-[icon-path=inner-path]:fill-white',
	error: 'fill-error **:data-[icon-path=inner-path]:fill-white',
	warning: 'fill-warning **:data-[icon-path=inner-path]:fill-black',
	unsaved: 'fill-unsaved **:data-[icon-path=inner-path]:fill-white',
};

const icon = computed(() =>
	props.kind === 'success' ? CheckmarkFilled16 : WarningFilled16,
);

const iconClass = computed(() => [
	'**:data-[icon-path=inner-path]:opacity-100 inline-block shrink-0',
	kindClass[props.kind],
]);
</script>

<template>
	<UiTooltip v-if="tooltip" :tip="tooltip">
		<component :is="icon" :class="iconClass" />
	</UiTooltip>
	<component :is="icon" v-else :class="iconClass" />
</template>
