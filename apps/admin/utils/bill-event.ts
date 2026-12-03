import type { BillEventForm } from '~/components/bills/events.vue';
import { isEqual } from 'radash';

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
	const original = originalEvents?.find(({ id }) => id === event.id);
	return !!original && !isEqual(original, event);
}
