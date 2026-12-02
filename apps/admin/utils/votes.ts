import type {
	Vote,
	VoteEvent,
	VoteEventWhere,
	VoteWhere,
} from '@politigraph/graphql/genql';
import { standardVoteOptions, voteCountKeyMap } from '~/constants/votes';

export type VoteIssueType =
	| 'COUNT_MISMATCHED'
	| 'DUPLICATED'
	| 'INVALID_OPTION'
	| 'MISSING_ORDER_NUMBER'
	| 'INVALID_VOTER_NAME'
	| 'UNLINKED_AFFILIATION'
	| 'MISSING_INFORMATION'
	| 'VOTE_RESULT_NOT_COMPLETED'
	| 'UNPUBLISHED';

export interface VoteIssue {
	type: VoteIssueType;
	id?: string;
	order?: number;
}

/**
 * Resolves the voter a row points at, preferring an unsaved selection over the persisted link.
 *
 * @param vote - Vote row with its persisted voter.
 * @param selectedVoterIds - Unsaved voter selections keyed by vote id.
 * @returns The person id the row should be linked to, or an empty string when unlinked.
 */
export function getEffectiveVoterId(
	vote: Pick<Vote, 'id'> & { voter: { id: string } | null },
	selectedVoterIds: Record<string, string>,
) {
	return selectedVoterIds[vote.id] ?? vote.voter?.id ?? '';
}

/**
 * Resolves the organization a row is affiliated with, preferring an unsaved selection over the persisted link.
 *
 * @param vote - Vote row with its persisted affiliation.
 * @param selectedAffiliationIds - Unsaved affiliation selections keyed by vote id.
 * @returns The organization id the row should be linked to, or an empty string when unlinked.
 */
export function getEffectiveAffiliationId(
	vote: Pick<Vote, 'id'> & { voter_affiliation: { id: string } | null },
	selectedAffiliationIds: Record<string, string>,
) {
	return selectedAffiliationIds[vote.id] ?? vote.voter_affiliation?.id ?? '';
}

type VoteFields = Pick<
	Vote,
	| 'id'
	| 'vote_order'
	| 'badge_number'
	| 'voter_name_raw'
	| 'voter_affiliation_raw'
	| 'option'
>;

const toVoteKey = (vote: VoteFields) =>
	JSON.stringify(
		(
			[
				'vote_order',
				'badge_number',
				'voter_name_raw',
				'voter_affiliation_raw',
				'option',
			] as const
		).map((key) => vote[key] ?? null),
	);

/**
 * Matches votes created without a known id back to the rows they were created from, by their saved fields.
 * Rows with identical fields are interchangeable, so any pairing between them stores the same votes.
 *
 * @param rows - Rows as sent to the create mutation, keyed by their temporary id.
 * @param createdVotes - Votes read back after the create, excluding votes that existed before.
 * @returns The created vote id for each row id.
 * @throws When a row has no matching created vote.
 */
export function matchCreatedVotes(
	rows: VoteFields[],
	createdVotes: VoteFields[],
) {
	const unmatchedByKey = Map.groupBy(createdVotes, toVoteKey);

	return new Map(
		rows.map((row) => {
			const createdId = unmatchedByKey.get(toVoteKey(row))?.shift()?.id;
			if (!createdId) {
				throw new Error(`No created vote matches row ${row.vote_order}`);
			}
			return [row.id, createdId];
		}),
	);
}

/**
 * Groups vote link changes by the node to connect or disconnect, so each node needs one mutation.
 *
 * @param changes - Per vote, the currently linked node id and the one it should link to ('' for none).
 * @returns Vote ids to connect and to disconnect, keyed by node id.
 */
export function groupVoteLinkChanges(
	changes: { voteId: string; from: string; to: string }[],
) {
	const changed = changes.filter(({ from, to }) => from !== to);
	const groupVoteIds = (key: 'from' | 'to') =>
		new Map(
			[...Map.groupBy(changed, (change) => change[key])]
				.filter(([nodeId]) => nodeId)
				.map(([nodeId, group]) => [nodeId, group.map(({ voteId }) => voteId)]),
		);

	return { connect: groupVoteIds('to'), disconnect: groupVoteIds('from') };
}

/**
 * Runs tasks in parallel and reruns the failed ones, so they must be safe to repeat.
 *
 * @param tasks - Idempotent tasks to run.
 * @param attempts - Maximum number of runs per task.
 * @throws The first error of the last attempt when some tasks still fail.
 */
export async function runWithRetries(
	tasks: (() => Promise<unknown>)[],
	attempts = 3,
) {
	const results = await Promise.allSettled(tasks.map((task) => task()));
	const failed = tasks.filter((_, i) => results[i]!.status === 'rejected');

	if (!failed.length) return;
	if (attempts <= 1) {
		throw (
			results.find(
				(result) => result.status === 'rejected',
			) as PromiseRejectedResult
		).reason;
	}

	await runWithRetries(failed, attempts - 1);
}

const MAX_VOTE_ORDER = 10_000;

/**
 * Finds the numeric vote orders missing between the lowest and highest present.
 *
 * @param orders - Vote orders as stored; non-numeric values and values above
 * `MAX_VOTE_ORDER` (e.g. a badge number typed into the order) are ignored.
 * @returns Missing orders in ascending order.
 */
export function findMissingOrders(orders: (string | null | undefined)[]) {
	const present = new Set(
		orders
			.map((order) => order?.trim() ?? '')
			.filter((order) => /^\d+$/.test(order))
			.map(Number)
			.filter((order) => order <= MAX_VOTE_ORDER),
	);
	if (!present.size) return [];

	const min = Math.min(...present);
	return Array.from(
		{ length: Math.max(...present) - min + 1 },
		(_, i) => min + i,
	).filter((order) => !present.has(order));
}

/**
 * Formats ascending orders as ranges, e.g. `6-12, 14, 16-20`.
 *
 * @param orders - Unique orders in ascending order.
 */
export function formatOrderRanges(orders: number[]) {
	return orders
		.reduce<[number, number][]>((ranges, order) => {
			const last = ranges.at(-1);
			return last?.[1] === order - 1
				? [...ranges.slice(0, -1), [last[0], order]]
				: [...ranges, [order, order]];
		}, [])
		.map(([start, end]) => (start === end ? `${start}` : `${start}-${end}`))
		.join(', ');
}

type ValidatedVote = Pick<
	Vote,
	| 'id'
	| 'vote_order'
	| 'badge_number'
	| 'option'
	| 'voter_name_raw'
	| 'voter_affiliation_raw'
> & {
	voter: { id: string } | null;
	voter_affiliation: { id: string } | null;
};

const blankWhere = (field: 'vote_order' | 'badge_number'): VoteWhere[] => [
	{ [field]: { eq: null } },
	{ [field]: { eq: '' } },
];

/**
 * Per-vote warnings, each as a client predicate and the `VoteWhere` matching the same votes.
 * The list's complete/incomplete filter is built from the `where`s, so keep both in step.
 */
export const voteWarningChecks = {
	MISSING_INFORMATION: {
		isIssue: (vote: ValidatedVote) =>
			!vote.id || !vote.vote_order || !vote.badge_number,
		where: {
			OR: [...blankWhere('vote_order'), ...blankWhere('badge_number')],
		},
	},
	INVALID_VOTER_NAME: {
		isIssue: (vote: ValidatedVote) => !vote.voter,
		where: { voter: null },
	},
	UNLINKED_AFFILIATION: {
		isIssue: (vote: ValidatedVote) => !vote.voter_affiliation,
		where: { voter_affiliation: null },
	},
} satisfies Partial<
	Record<
		VoteIssueType,
		{ isIssue: (vote: ValidatedVote) => boolean; where: VoteWhere }
	>
>;

/**
 * Vote event warnings, each as a client predicate and the `VoteEventWhere` matching the same events.
 */
export const voteEventWarningChecks = {
	VOTE_RESULT_NOT_COMPLETED: {
		isIssue: ({ result }: Pick<VoteEvent, 'result'>) => !result,
		where: { OR: [{ result: { eq: null } }, { result: { eq: '' } }] },
	},
} satisfies Partial<
	Record<
		VoteIssueType,
		{
			isIssue: (voteEvent: Pick<VoteEvent, 'result'>) => boolean;
			where: VoteEventWhere;
		}
	>
>;

/**
 * Matches vote events whose detail page shows a data warning, except missing order numbers,
 * which a `where` cannot express.
 */
export const incompleteVoteEventWhere: VoteEventWhere = {
	OR: [
		{
			votes: {
				some: {
					OR: Object.values(voteWarningChecks).map(({ where }) => where),
				},
			},
		},
		...Object.values(voteEventWarningChecks).map(({ where }) => where),
	],
};

/**
 * Lists vote event level notices, which never block publishing.
 *
 * @param voteEvent - Vote event with its result and publish status.
 */
export function getVoteEventNotices({
	result,
	publish_status,
}: Pick<VoteEvent, 'result' | 'publish_status'>): VoteIssue[] {
	return [
		...(publish_status !== 'PUBLISHED'
			? [{ type: 'UNPUBLISHED' as const }]
			: []),
		...(voteEventWarningChecks.VOTE_RESULT_NOT_COMPLETED.isIssue({ result })
			? [{ type: 'VOTE_RESULT_NOT_COMPLETED' as const }]
			: []),
	];
}

/**
 * Validates vote rows against the summary header and per-row constraints.
 *
 * @param votes - Vote rows plus the summary counts they should match.
 * @returns Validation errors and warnings for the provided votes.
 */
export function validateVotes({
	votes,
	...summaryHeader
}: Pick<
	VoteEvent,
	'agree_count' | 'disagree_count' | 'abstain_count' | 'novote_count'
> & {
	votes: ValidatedVote[];
}) {
	const errors: VoteIssue[] = [];
	const warnings: VoteIssue[] = [];

	const getVoterKey = (vote: (typeof votes)[number]) =>
		vote.voter?.id ?? vote.voter_name_raw;

	const countByOption = new Map<string, number>();
	const countByVoterKey = new Map<string | null, number>();

	votes.forEach((vote) => {
		countByOption.set(vote.option, (countByOption.get(vote.option) ?? 0) + 1);
		countByVoterKey.set(
			getVoterKey(vote),
			(countByVoterKey.get(getVoterKey(vote)) ?? 0) + 1,
		);
	});

	if (
		[...voteCountKeyMap.entries()].some(
			([option, key]) =>
				(countByOption.get(option) ?? 0) !== (summaryHeader[key] ?? 0),
		)
	) {
		errors.push({
			type: 'COUNT_MISMATCHED',
		});
	}

	findMissingOrders(votes.map((vote) => vote.vote_order)).forEach((order) =>
		warnings.push({ type: 'MISSING_ORDER_NUMBER', order }),
	);

	votes.forEach((vote) => {
		Object.entries(voteWarningChecks).forEach(([type, { isIssue }]) => {
			if (isIssue(vote)) {
				warnings.push({ type: type as VoteIssueType, id: vote.id });
			}
		});

		if (!standardVoteOptions.includes(vote.option)) {
			errors.push({ type: 'INVALID_OPTION', id: vote.id });
		}

		if ((countByVoterKey.get(getVoterKey(vote)) ?? 0) > 1) {
			errors.push({
				type: 'DUPLICATED',
				id: vote.id,
			});
		}
	});

	return { errors, warnings };
}
