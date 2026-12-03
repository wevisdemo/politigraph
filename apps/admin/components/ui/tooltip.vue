<script setup lang="ts">
import type {
	TooltipAlignment,
	TooltipDirection,
} from '~/composables/use-tooltip-placement';

const props = withDefaults(
	defineProps<{
		tip?: string;
		direction?: TooltipDirection;
		alignment?: TooltipAlignment;
	}>(),
	{ tip: '', direction: 'top', alignment: 'center' },
);

const { placement, place } = useTooltipPlacement(() => ({
	direction: props.direction,
	alignment: props.alignment,
}));
</script>

<template>
	<cv-tooltip
		:direction="placement.direction"
		:alignment="placement.alignment"
		@mouseenter="place"
		@focusin="place"
	>
		<template #content>
			<slot name="content">{{ tip }}</slot>
		</template>
		<slot />
	</cv-tooltip>
</template>
