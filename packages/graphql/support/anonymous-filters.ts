const published = { publish_status: { eq: 'PUBLISHED' } };
const unpublished = { publish_status: { eq: 'UNPUBLISHED' } };
const hiddenMembership = {
	OR: [
		{ member: { Person: unpublished } },
		{ member: { Organization: unpublished } },
		{ post: { organization: unpublished } },
	],
};

const BILL_EVENTS = [
	'BillVoteEvent',
	'BillMergeEvent',
	'BillEnactEvent',
	'BillRejectEvent',
	'BillRoyalAssentEvent',
];

/** What an anonymous caller may see of each node type */
export const anonymousFilters: Record<string, unknown> = {
	Person: published,
	Organization: published,
	VoteEvent: published,
	...Object.fromEntries(BILL_EVENTS.map((type) => [type, published])),
	Vote: { vote_event: published },
	Post: { NOT: { organization: unpublished } },
	Membership: { NOT: hiddenMembership },
	AlternatePersonName: { NOT: { named_entity: unpublished } },
	AlternateName: {
		NOT: {
			OR: [
				{ named_entity: { Person: unpublished } },
				{ named_entity: { Organization: unpublished } },
			],
		},
	},
	Link: {
		NOT: {
			OR: [
				{ owner: { Membership: hiddenMembership } },
				...['Person', 'Organization', 'VoteEvent', ...BILL_EVENTS].map(
					(type) => ({ owner: { [type]: unpublished } }),
				),
			],
		},
	},
};
