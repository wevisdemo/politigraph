import {
	createEmptyMembershipPost,
	getCreatePostOption,
	getDeletedMemberships,
	getNewPostRole,
	isNewPostId,
	withEditablePost,
} from '~/utils/membership';
import { describe, expect, test } from 'vitest';

describe('withEditablePost', () => {
	const organization = {
		id: 'org',
		name: 'Org',
		classification: 'POLITICAL_PARTY',
	};
	const post = { id: 'post', role: 'Member', organization };

	test('keeps a complete post and fills a missing post or organization with empty values', () => {
		expect(withEditablePost({ id: 'm1', post })).toEqual({ id: 'm1', post });
		expect(withEditablePost({ id: 'm2', post: null })).toEqual({
			id: 'm2',
			post: createEmptyMembershipPost(),
		});
		expect(
			withEditablePost({ id: 'm3', post: { ...post, organization: null } }),
		).toEqual({
			id: 'm3',
			post: { ...post, organization: createEmptyMembershipPost().organization },
		});
	});
});

describe('getDeletedMemberships', () => {
	test('returns saved memberships marked deleted or left out, not unsaved ones', () => {
		const original = [{ id: 'kept' }, { id: 'marked' }, { id: 'removed' }];
		const edited = [
			{ id: 'kept', mode: 'edited' as const },
			{ id: 'marked', mode: 'deleted' as const },
			{ id: 'unsaved', mode: 'deleted' as const },
		];

		expect(getDeletedMemberships(original, edited)).toEqual([
			{ id: 'marked' },
			{ id: 'removed' },
		]);
	});
});

describe('getCreatePostOption', () => {
	const leader = { label: 'หัวหน้าพรรค', value: 'p1' };

	test('offers to create a typed role only when no post has that exact name', () => {
		expect(getCreatePostOption([leader], ' ')).toBeNull();
		expect(getCreatePostOption([leader], ' หัวหน้าพรรค ')).toBeNull();

		const created = getCreatePostOption([leader], ' หัวหน้า ');
		expect(created).toEqual({
			label: ' หัวหน้า ',
			value: 'new-post:หัวหน้า',
		});
		expect(isNewPostId(created!.value)).toBe(true);
		expect(getNewPostRole(created!.value)).toBe('หัวหน้า');
		expect(isNewPostId(leader.value)).toBe(false);
	});
});
