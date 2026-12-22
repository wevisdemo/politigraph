import type { MembershipUpdateInput } from '@politigraph/graphql/genql';
import { stagedRowClass } from '~/composables/use-staged-editor';
import type {
	MembershipMode,
	MembershipProp,
	OriginalMembership,
} from '~/types/membership';
import { formatDate } from './date';
import type { UpdateFields } from './update-input';

export const membershipFields = [
	'start_date',
	'end_date',
	'is_current',
	'order',
	'label',
	'province',
	'district_number',
	'list_number',
] as const satisfies UpdateFields<MembershipUpdateInput>;

type EditablePost = MembershipProp['post'];

type FetchedPost = Omit<EditablePost, 'organization'> & {
	organization: EditablePost['organization'] | null;
};

const createEmptyOrganization = (
	classification = '',
): EditablePost['organization'] => ({
	id: '',
	name: '',
	classification,
});

export const createEmptyMembershipPost = (
	classification = '',
): EditablePost => ({
	id: '',
	role: '',
	organization: createEmptyOrganization(classification),
});

/**
 * Fills a missing post or post organization with empty values, so the membership forms can edit the membership
 * @param membership - membership as fetched, whose post and its organization may be null
 * @returns the membership with a complete post to edit
 */
export const withEditablePost = <T extends { post: FetchedPost | null }>(
	membership: T,
): Omit<T, 'post'> & { post: EditablePost } => ({
	...membership,
	post: membership.post
		? {
				...membership.post,
				organization: membership.post.organization ?? createEmptyOrganization(),
			}
		: createEmptyMembershipPost(),
});

const NEW_POST_ID_PREFIX = 'new-post:';

export const isNewPostId = (id: string) => id.startsWith(NEW_POST_ID_PREFIX);

export const getNewPostRole = (id: string) =>
	id.slice(NEW_POST_ID_PREFIX.length);

type PostOption = { label: string; value: string };

/**
 * Makes an option to create the typed role as a new post, unless a post already has that exact name
 * @param posts - saved posts and the new posts picked before saving
 * @param typedRole - text typed in the post field
 * @returns the option labelled with the typed text, or null
 */
export const getCreatePostOption = (
	posts: PostOption[],
	typedRole: string,
): PostOption | null => {
	const role = typedRole.trim();

	return !role || posts.some(({ label }) => label.trim() === role)
		? null
		: { label: typedRole, value: `${NEW_POST_ID_PREFIX}${role}` };
};

const orderOf = ({ order }: Pick<MembershipProp, 'order'>) => order ?? 0;

export const byOrderDescending = <T extends Pick<MembershipProp, 'order'>>(
	a: T,
	b: T,
) => orderOf(b) - orderOf(a);

type DatedMembership = Pick<
	MembershipProp,
	'start_date' | 'end_date' | 'is_current'
>;

const CURRENT_END = '9999-12-31';

const chronologicalKey = ({
	start_date,
	end_date,
	is_current,
}: DatedMembership) => {
	const end = is_current ? CURRENT_END : end_date;
	return end ? `${end} ${start_date ?? ''}` : null;
};

/**
 * Finds where a new membership goes: by end date with current ones last, then by start date, or last when its end is unknown
 * @param earliestFirst - the member's other memberships, earliest first
 * @param membership - the new membership
 * @returns the index to insert the new membership at
 */
export const getInsertIndex = (
	earliestFirst: DatedMembership[],
	membership: DatedMembership,
) => {
	const key = chronologicalKey(membership);
	const index = key
		? earliestFirst.findIndex((m) => {
				const other = chronologicalKey(m);
				return other !== null && other > key;
			})
		: -1;

	return index === -1 ? earliestFirst.length : index;
};

/**
 * Numbers a list shown latest first from its length down to 1
 * @param latestFirst - the list as shown, latest first
 */
export const withRenumberedOrders = <T extends Pick<MembershipProp, 'order'>>(
	latestFirst: T[],
) =>
	latestFirst.map((m, index) => ({ ...m, order: latestFirst.length - index }));

const compareDates = (a: string | null, b: string | null) =>
	a && b ? Math.sign(a.localeCompare(b)) : 0;

const isOlder = (upper: DatedMembership, lower: DatedMembership) => {
	const comparisons = [
		compareDates(upper.start_date, lower.start_date),
		compareDates(
			upper.is_current ? CURRENT_END : upper.end_date,
			lower.is_current ? CURRENT_END : lower.end_date,
		),
	];

	return comparisons.includes(-1) && !comparisons.includes(1);
};

/**
 * Whether a moved membership sits above an older one or below a newer one, comparing only the dates both rows have
 * @param latestFirst - the list as shown after the move, latest first
 * @param index - where the moved membership is now
 */
export const hasOrderConflict = (
	latestFirst: DatedMembership[],
	index: number,
) => {
	const moved = latestFirst[index];

	return (
		!!moved &&
		latestFirst.some((m, i) =>
			i < index ? isOlder(m, moved) : i > index && isOlder(moved, m),
		)
	);
};

/**
 * Puts a reordered part of a list back into the slots that part held, leaving the other items where they were
 * @param all - the whole list
 * @param part - some items of the list, in their new order
 */
export const replaceInPlace = <T extends { id: string }>(
	all: T[],
	part: T[],
) => {
	const slots = all.flatMap((m, i) =>
		part.some(({ id }) => id === m.id) ? [i] : [],
	);

	return all.map((m, i) => {
		const slot = slots.indexOf(i);
		return slot === -1 ? m : (part[slot] ?? m);
	});
};

export const UNKNOWN_DATE_TEXT = 'ไม่ทราบวันที่';
export const NOT_ENDED_TEXT = 'ยังไม่สิ้นสุด';

export const formatMembershipStart = ({
	start_date,
}: Pick<MembershipProp, 'start_date'>) =>
	formatDate(start_date) ?? UNKNOWN_DATE_TEXT;

export const formatMembershipEnd = ({
	end_date,
	is_current,
}: Pick<MembershipProp, 'end_date' | 'is_current'>) =>
	formatDate(end_date) ?? (is_current ? NOT_ENDED_TEXT : UNKNOWN_DATE_TEXT);

/**
 * Sorts a post's memberships with current ones first, then latest start first, with unknown start dates last
 */
export const byCurrentThenLatestStart = (
	a: Pick<MembershipProp, 'is_current' | 'start_date'>,
	b: Pick<MembershipProp, 'is_current' | 'start_date'>,
) =>
	Number(b.is_current) - Number(a.is_current) ||
	(b.start_date ?? '').localeCompare(a.start_date ?? '');

/**
 * Finds the saved memberships that saving the edited list would delete
 * @param original - memberships as saved
 * @param edited - memberships being edited, where deleted ones are marked or left out
 * @returns the saved memberships that are no longer active
 */
export const getDeletedMemberships = <T extends { id?: string | null }>(
	original: T[],
	edited: Pick<MembershipProp, 'id' | 'mode'>[],
) =>
	original.filter(
		({ id }) => !edited.some((m) => m.id === id && m.mode !== 'deleted'),
	);

type SavedMembership = OriginalMembership | MembershipProp;

const isMembershipChanged = (m: MembershipProp, original: SavedMembership) =>
	membershipFields.some((field) => m[field] !== original[field]) ||
	(m.post.id || null) !== (original.post?.id || null) ||
	(m.post.organization.id || null) !==
		(original.post?.organization?.id || null) ||
	JSON.stringify(m.links) !== JSON.stringify(original.links) ||
	m.member?.id !== original.member?.id ||
	m.memberType !== original.memberType;

/**
 * Tells how a membership differs from the saved ones, so a row edited back to its saved values counts as unchanged
 * @param m - membership being edited
 * @param originals - memberships as saved
 * @returns deleted when marked, new when not saved yet, edited when it differs from its saved values
 */
export const getMembershipMode = (
	m: MembershipProp,
	originals: SavedMembership[],
): MembershipMode | undefined => {
	if (m.mode === 'deleted') return 'deleted';
	const original = originals.find(({ id }) => id === m.id);
	if (!original) return 'new';
	return isMembershipChanged(m, original) ? 'edited' : undefined;
};

export const membershipRowClass = (
	m: MembershipProp,
	originals: SavedMembership[],
) => stagedRowClass(getMembershipMode(m, originals));

/**
 * Whether saving the edited memberships would change anything
 * @param edited - memberships being edited
 * @param originals - memberships as saved
 */
export const hasMembershipChanges = (
	edited: MembershipProp[],
	originals: SavedMembership[],
) =>
	getDeletedMemberships(originals, edited).length > 0 ||
	edited.some((m) => m.mode !== 'deleted' && getMembershipMode(m, originals));
