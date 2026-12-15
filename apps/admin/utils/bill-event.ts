import type { VoteEventType } from '@politigraph/graphql/genql';
import type { BillEventForm } from '~/components/bills/events.vue';
import { voteEventOptionalTypes } from '~/constants/bill-event';
import { isEqual } from 'radash';

export const isVoteEventOptional = (classification?: VoteEventType | null) =>
	!!classification && voteEventOptionalTypes.includes(classification);

/**
 * Tells whether an existing bill event differs from its saved version.
 *
 * @param originalEvents - Bill events as last loaded.
 * @param event - Bill event as currently edited.
 * @returns `false` for events without a saved version.
 */
export function isBillEventEdited(
	originalEvents: BillEventForm[] | undefined,
	event: BillEventForm,
) {
	const { mode: _, ...current } = event;
	const original = originalEvents?.find(({ id }) => id === event.id);
	return !!original && !isEqual(original, current);
}
