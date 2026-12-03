export type TooltipDirection = 'top' | 'bottom' | 'left' | 'right';
export type TooltipAlignment = 'start' | 'center' | 'end';

interface TooltipPlacement {
	direction: TooltipDirection;
	alignment: TooltipAlignment;
}

type Edges = Record<'top' | 'bottom' | 'left' | 'right', number>;

const CARBON_TOOLTIP_OFFSET_PX = 13;

const oppositeDirections: Record<TooltipDirection, TooltipDirection> = {
	top: 'bottom',
	bottom: 'top',
	left: 'right',
	right: 'left',
};

const getAncestors = (element: Element | null): Element[] =>
	element ? [element, ...getAncestors(element.parentElement)] : [];

const getVisibleBounds = (trigger: HTMLElement): Edges =>
	getAncestors(trigger.parentElement)
		.filter((ancestor) => {
			const { overflowX, overflowY } = getComputedStyle(ancestor);
			return overflowX !== 'visible' || overflowY !== 'visible';
		})
		.map((ancestor) => ancestor.getBoundingClientRect())
		.reduce(
			(bounds, rect) => ({
				top: Math.max(bounds.top, rect.top),
				bottom: Math.min(bounds.bottom, rect.bottom),
				left: Math.max(bounds.left, rect.left),
				right: Math.min(bounds.right, rect.right),
			}),
			{ top: 0, bottom: innerHeight, left: 0, right: innerWidth },
		);

function getTooltipPlacement(
	trigger: Edges,
	tip: { width: number; height: number },
	bounds: Edges,
	preferred: TooltipPlacement,
): TooltipPlacement {
	const space: Edges = {
		top: trigger.top - bounds.top,
		bottom: bounds.bottom - trigger.bottom,
		left: trigger.left - bounds.left,
		right: bounds.right - trigger.right,
	};
	const isVertical = ['top', 'bottom'].includes(preferred.direction);
	const opposite = oppositeDirections[preferred.direction];

	const direction =
		space[preferred.direction] >=
			(isVertical ? tip.height : tip.width) + CARBON_TOOLTIP_OFFSET_PX ||
		space[preferred.direction] >= space[opposite]
			? preferred.direction
			: opposite;

	const [start, end] = isVertical
		? (['left', 'right'] as const)
		: (['top', 'bottom'] as const);
	const tipLength = isVertical ? tip.width : tip.height;
	const overhang = (tipLength - (trigger[end] - trigger[start])) / 2;

	const fits: Record<TooltipAlignment, boolean> = {
		start: bounds[end] - trigger[start] >= tipLength,
		center: space[start] >= overhang && space[end] >= overhang,
		end: trigger[end] - bounds[start] >= tipLength,
	};

	const alignment =
		([preferred.alignment, 'center', 'start', 'end'] as const).find(
			(candidate) => fits[candidate],
		) ?? preferred.alignment;

	return { direction, alignment };
}

/**
 * Keeps a Carbon tooltip inside the visible area of the page and its scroll containers.
 * The direction flips to the opposite side only when that side has more room,
 * and the alignment falls back to center, start, then end along the other axis.
 *
 * @param getPreferred - Placement to keep when it fits.
 * @returns The placement to render, and a handler to bind to the trigger's `mouseenter` and `focusin`.
 */
export function useTooltipPlacement(getPreferred: () => TooltipPlacement) {
	const placement = ref(getPreferred());

	function place({ currentTarget }: Event) {
		const trigger = currentTarget as HTMLElement;
		const tip = trigger.querySelector<HTMLElement>('.bx--assistive-text');
		if (!tip) return;

		placement.value = getTooltipPlacement(
			trigger.getBoundingClientRect(),
			{ width: tip.offsetWidth, height: tip.offsetHeight },
			getVisibleBounds(trigger),
			getPreferred(),
		);
	}

	return { placement, place };
}
