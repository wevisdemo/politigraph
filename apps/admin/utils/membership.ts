import type { MembershipProp } from '~/types/membership';
import { formatDate } from './date';

type EditablePost = MembershipProp['post'];

type FetchedPost = Omit<EditablePost, 'organization'> & {
	organization: EditablePost['organization'] | null;
};

const createEmptyOrganization = (): EditablePost['organization'] => ({
	id: '',
	name: '',
	classification: '',
});

export const createEmptyMembershipPost = (): EditablePost => ({
	id: '',
	role: '',
	organization: createEmptyOrganization(),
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

const UNKNOWN_DATE_TEXT = 'ไม่มีข้อมูล';

export const formatMembershipStart = ({
	start_date,
}: Pick<MembershipProp, 'start_date'>) =>
	formatDate(start_date) ?? UNKNOWN_DATE_TEXT;

export const formatMembershipEnd = ({
	end_date,
	is_current,
}: Pick<MembershipProp, 'end_date' | 'is_current'>) =>
	formatDate(end_date) ?? (is_current ? '-' : UNKNOWN_DATE_TEXT);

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
