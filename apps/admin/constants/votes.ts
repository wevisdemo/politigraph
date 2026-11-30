import type { VoteIssueType } from '~/utils/votes';

export const voteIssueCopy: Record<
	VoteIssueType,
	{ title: string; description: string }
> = {
	COUNT_MISMATCHED: {
		title: 'Vote Count Mismatch',
		description:
			'ตรวจสอบผลการลงมติรายคนเทียบกับเอกสารต้นฉบับ และแก้ไขให้ตรงกัน',
	},
	DUPLICATED: {
		title: 'Duplicate Votes',
		description: 'ลบรายการที่ซ้ำออก',
	},
	INVALID_OPTION: {
		title: 'Unexpected Vote Types',
		description: 'แก้ไขผลการลงคะแนนให้ตรงตามตัวเลือกที่มีในระบบ',
	},
	MISSING_ORDER_NUMBER: {
		title: 'Missing Order Number',
		description: 'ขาดผู้ลงมติลำดับที่',
	},
	INVALID_VOTER_NAME: {
		title: 'Unrecognized Voter Names',
		description: 'ตรวจสอบชื่อให้ตรงกับชื่อในระบบ',
	},
	UNLINKED_AFFILIATION: {
		title: 'Unrecognized Affiliations',
		description: 'ตรวจสอบชื่อสังกัดให้ตรงกับชื่อในระบบ',
	},
	MISSING_INFORMATION: {
		title: 'Missing Info',
		description: 'เติมข้อมูลให้ครบทุกคอลัมน์',
	},
	VOTE_RESULT_NOT_COMPLETED: {
		title: 'Vote Result is not completed',
		description:
			"มตินี้จะขึ้นสถานะ 'รอการตรวจสอบ' จนกว่าจะเลือกผลลัพธ์ในช่อง Vote Result",
	},
	UNPUBLISHED: {
		title: 'This item is unpublished',
		description: 'มตินี้จะยังไม่ถูกเผยแพร่จนกว่าจะกดปุ่ม Published',
	},
};

export const VOTER_CELL_KEY = 'voter';
export const AFFILIATION_CELL_KEY = 'affiliation';

export const standardVoteOptions = [
	'เห็นด้วย',
	'ไม่เห็นด้วย',
	'งดออกเสียง',
	'ไม่ลงคะแนนเสียง',
	'ลา / ขาดลงมติ',
];

export const voteCountKeyMap = new Map<
	string,
	'agree_count' | 'disagree_count' | 'novote_count' | 'abstain_count'
>([
	['เห็นด้วย', 'agree_count'],
	['ไม่เห็นด้วย', 'disagree_count'],
	['งดออกเสียง', 'abstain_count'],
	['ไม่ลงคะแนนเสียง', 'novote_count'],
]);
