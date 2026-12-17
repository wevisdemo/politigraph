import {
	byCurrentThenLatestStart,
	createEmptyMembershipPost,
	getCreatePostOption,
	getDeletedMemberships,
	getInsertIndex,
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

describe('membership order', () => {
	test('inserts a new membership by end date with current ones last, then by start date, or last when its end is unknown', () => {
		const earliestFirst = [
			{ start_date: '2019-01-01', end_date: '2020-01-01', is_current: false },
			{ start_date: null, end_date: null, is_current: false },
			{ start_date: '2010-01-01', end_date: null, is_current: true },
		];
		const ended = (start_date: string, end_date: string) => ({
			start_date,
			end_date,
			is_current: false,
		});

		expect(
			getInsertIndex(earliestFirst, ended('2017-01-01', '2018-01-01')),
		).toBe(0);
		expect(
			getInsertIndex(earliestFirst, ended('2021-01-01', '2022-01-01')),
		).toBe(2);
		expect(
			getInsertIndex(earliestFirst, {
				start_date: '2020-01-01',
				end_date: null,
				is_current: true,
			}),
		).toBe(3);
		expect(
			getInsertIndex(earliestFirst, {
				start_date: '2005-01-01',
				end_date: null,
				is_current: false,
			}),
		).toBe(3);
	});

	test('sorts post memberships current first, then latest start, unknown start last', () => {
		const rows = [
			{ id: 'ended-unknown', is_current: false, start_date: null },
			{ id: 'ended', is_current: false, start_date: '2020-01-01' },
			{ id: 'current-old', is_current: true, start_date: '2019-01-01' },
			{ id: 'current-new', is_current: true, start_date: '2023-01-01' },
		];

		expect(rows.toSorted(byCurrentThenLatestStart).map(({ id }) => id)).toEqual(
			['current-new', 'current-old', 'ended', 'ended-unknown'],
		);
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
