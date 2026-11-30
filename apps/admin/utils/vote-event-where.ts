import type {
	OrganizationType,
	VoteEventType,
	VoteEventWhere,
} from '@politigraph/graphql/genql';
import { incompleteVoteEventWhere } from '~/utils/votes';

const published: VoteEventWhere = { publish_status: { eq: 'PUBLISHED' } };

const statusWhere: Record<string, VoteEventWhere> = {
	PUBLISHED: published,
	PUBLISHED_COMPLETE: { AND: [published, { NOT: incompleteVoteEventWhere }] },
	PUBLISHED_INCOMPLETE: { AND: [published, incompleteVoteEventWhere] },
	UNPUBLISHED: { publish_status: { eq: 'UNPUBLISHED' } },
	ERROR: { publish_status: { eq: 'ERROR' } },
};

const organizationCount = (count: number): VoteEventWhere => ({
	organizationsConnection: { aggregate: { count: { nodes: { eq: count } } } },
});

const someOrganization = (classification: OrganizationType) => ({
	organizations: { some: { classification: { eq: classification } } },
});

const assemblyGroupWhere: Record<string, VoteEventWhere[]> = {
	HOUSE_OF_REPRESENTATIVE: [
		organizationCount(1),
		someOrganization('HOUSE_OF_REPRESENTATIVE'),
	],
	HOUSE_OF_SENATE: [organizationCount(1), someOrganization('HOUSE_OF_SENATE')],
	JOINT_SITTING: [
		organizationCount(2),
		someOrganization('HOUSE_OF_REPRESENTATIVE'),
		someOrganization('HOUSE_OF_SENATE'),
	],
};

const exactOrganizations = (ids: string[]): VoteEventWhere[] => [
	{ organizations: { all: { id: { in: ids } } } },
	organizationCount(ids.length),
];

const classificationWhere = (
	classification: string[],
): VoteEventWhere | null => {
	const types = classification.filter(
		(c) => c !== '__NULL__',
	) as VoteEventType[];
	const filters: VoteEventWhere[] = [
		...(types.length ? [{ classification: { in: types } }] : []),
		...(classification.includes('__NULL__')
			? [{ classification: { eq: null } }]
			: []),
	];

	if (!filters.length) return null;
	return filters.length === 1 ? filters[0]! : { OR: filters };
};

/**
 * Builds the vote event list filter.
 *
 * @param filters.status - `ALL`, a publish status, or `PUBLISHED_COMPLETE` / `PUBLISHED_INCOMPLETE`.
 * @param filters.assembly - `ALL`, an `assemblyGroupWhere` key, or organization ids joined by `|` for an exact match.
 * @param filters.classification - Vote event types, with `__NULL__` for no classification.
 * @returns The where input, or `null` when no classification is selected so nothing can match.
 */
export function buildVoteEventWhere({
	search,
	status,
	assembly,
	classification,
}: {
	search: string;
	status: string;
	assembly: string;
	classification: string[];
}): VoteEventWhere | null {
	const classificationFilter = classificationWhere(classification);
	if (!classificationFilter) return null;

	return {
		AND: [
			...(search
				? [
						{
							OR: [
								{ title: { contains: search } },
								{ nickname: { contains: search } },
							],
						},
					]
				: []),
			...(assembly === 'ALL'
				? []
				: (assemblyGroupWhere[assembly] ??
					exactOrganizations(assembly.split('|')))),
			...(statusWhere[status] ? [statusWhere[status]] : []),
			classificationFilter,
		],
	};
}
