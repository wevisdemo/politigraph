import type { BillEvent, VoteEventType } from '@politigraph/graphql/genql';

/** Bill vote event classifications that count as complete without a linked vote event */
export const voteEventOptionalTypes: VoteEventType[] = ['MP_2', 'SENATE_2'];

export const eventTypeLabels: Record<BillEvent['__typename'], string> = {
	BillEnactEvent: 'ประกาศเป็นกฎหมาย',
	BillMergeEvent: 'รวมร่าง',
	BillRejectEvent: 'ตกไป',
	BillRoyalAssentEvent: 'ทูลเกล้าทูลกระหม่อมถวาย',
	BillVoteEvent: 'ลงมติ',
};
