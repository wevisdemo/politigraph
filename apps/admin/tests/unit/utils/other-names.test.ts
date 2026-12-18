import {
	diffOtherNames,
	isCurrentName,
	otherNamesUpdate,
} from '~/utils/other-names';
import { describe, expect, test } from 'vitest';

describe('other names', () => {
	const saved = {
		id: '1',
		firstname: 'ก',
		middlename: null,
		lastname: 'ข',
		description: 'ชื่อเก่า',
	};

	test('creates new names with empty optional fields as null, updates edited ones and deletes removed ones', () => {
		const edited = { ...saved, id: '2', description: 'แก้ไข' };
		const diff = diffOtherNames(
			[saved, { ...saved, id: '2' }],
			[
				edited,
				{
					id: '',
					firstname: 'ค',
					middlename: '',
					lastname: 'ง',
					description: '',
				},
			],
		);

		expect(otherNamesUpdate(diff)).toEqual({
			AlternatePersonName: [
				{
					create: [
						{
							node: {
								firstname: 'ค',
								middlename: null,
								lastname: 'ง',
								description: null,
							},
						},
					],
					delete: [{ where: { node: { id: { in: ['1'] } } } }],
				},
				{
					update: {
						where: { node: { id: { eq: '2' } } },
						node: { description: { set: 'แก้ไข' } },
					},
				},
			],
		});
		expect(otherNamesUpdate(diffOtherNames([saved], [saved]))).toBeUndefined();
	});

	test('treats a removed name that became the current name as moved, not lost', () => {
		expect(
			isCurrentName(saved, { firstname: 'ก', middlename: '', lastname: 'ข' }),
		).toBe(true);
		expect(isCurrentName(saved, { firstname: 'ก', lastname: 'ค' })).toBe(false);
	});
});
