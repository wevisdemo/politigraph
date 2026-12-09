import type { VoteEventType } from '@politigraph/graphql/genql';

export const voteEventTypes: { label: string; value: VoteEventType }[] = [
	{ label: 'สส. วาระ 1', value: 'MP_1' },
	{ label: 'สส. วาระ 2', value: 'MP_2' },
	{ label: 'สส. วาระ 3', value: 'MP_3' },
	{ label: 'สว. วาระ 1', value: 'SENATE_1' },
	{ label: 'สว. วาระ 2', value: 'SENATE_2' },
	{ label: 'สว. วาระ 3', value: 'SENATE_3' },
	{ label: 'โหวตนายก', value: 'PM_VOTE' },
	{ label: 'สส. วาระ ก่อนตั้ง กมธ. ร่วมฯ', value: 'MP_AMEND' },
	{ label: 'สส. วาระ หลังตั้ง กมธ. ร่วมฯ', value: 'JOINT_COMMITEE_MP' },
	{ label: 'สว. วาระ หลังตั้ง กมธ. ร่วมฯ', value: 'JOINT_COMMITEE_SENATE' },
	{ label: 'สส. วาระ ลงมติยืนยันร่าง', value: 'MP_OVERRIDE' },
];
