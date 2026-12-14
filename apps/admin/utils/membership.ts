import type { MembershipProp } from '~/types/membership';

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
