<script setup lang="ts">
import type {
	TooltipAlignment,
	TooltipDirection,
} from '~/composables/use-tooltip-placement';

const props = withDefaults(
	defineProps<{
		tipPosition?: TooltipDirection;
		tipAlignment?: TooltipAlignment;
	}>(),
	{ tipPosition: 'top', tipAlignment: 'center' },
);

const { placement, place } = useTooltipPlacement(() => ({
	direction: props.tipPosition,
	alignment: props.tipAlignment,
}));
</script>

<template>
	<cv-icon-button
		:tip-position="placement.direction"
		:tip-alignment="placement.alignment"
		@mouseenter="place"
		@focusin="place"
	/>
</template>
