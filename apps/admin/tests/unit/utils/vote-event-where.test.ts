import { buildVoteEventWhere } from '~/utils/vote-event-where';
import { incompleteVoteEventWhere } from '~/utils/votes';
import { describe, expect, test } from 'vitest';

const allFilters = {
	search: '',
	status: 'ALL',
	assembly: 'ALL',
	classification: ['MP_1'],
};
const classificationIn = { classification: { in: ['MP_1'] } };
const count = (n: number) => ({
	organizationsConnection: { aggregate: { count: { nodes: { eq: n } } } },
});
const some = (classification: string) => ({
	organizations: { some: { classification: { eq: classification } } },
});
const published = { publish_status: { eq: 'PUBLISHED' } };

describe('buildVoteEventWhere', () => {
	test.each([
		{
			filter: { search: 'งบ' },
			expected: [
				{
					OR: [{ title: { contains: 'งบ' } }, { nickname: { contains: 'งบ' } }],
				},
			],
		},
		{ filter: { status: 'PUBLISHED' }, expected: [published] },
		{
			filter: { status: 'PUBLISHED_COMPLETE' },
			expected: [{ AND: [published, { NOT: incompleteVoteEventWhere }] }],
		},
		{
			filter: { status: 'PUBLISHED_INCOMPLETE' },
			expected: [{ AND: [published, incompleteVoteEventWhere] }],
		},
		{
			filter: { status: 'ERROR' },
			expected: [{ publish_status: { eq: 'ERROR' } }],
		},
		{
			filter: { assembly: 'HOUSE_OF_REPRESENTATIVE' },
			expected: [count(1), some('HOUSE_OF_REPRESENTATIVE')],
		},
		{
			filter: { assembly: 'JOINT_SITTING' },
			expected: [
				count(2),
				some('HOUSE_OF_REPRESENTATIVE'),
				some('HOUSE_OF_SENATE'),
			],
		},
		{
			filter: { assembly: 'rep-26|sen-13' },
			expected: [
				{ organizations: { all: { id: { in: ['rep-26', 'sen-13'] } } } },
				count(2),
			],
		},
	])('filters $filter', ({ filter, expected }) => {
		expect(buildVoteEventWhere({ ...allFilters, ...filter })).toEqual({
			AND: [...expected, classificationIn],
		});
	});

	test.each([
		{ classification: [], expected: null },
		{
			classification: ['__NULL__'],
			expected: { AND: [{ classification: { eq: null } }] },
		},
		{
			classification: ['MP_1', '__NULL__'],
			expected: {
				AND: [{ OR: [classificationIn, { classification: { eq: null } }] }],
			},
		},
	])(
		'handles classification $classification',
		({ classification, expected }) => {
			expect(buildVoteEventWhere({ ...allFilters, classification })).toEqual(
				expected,
			);
		},
	);
});
