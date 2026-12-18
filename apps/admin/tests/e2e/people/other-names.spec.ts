import { expect, test, type Page } from '@playwright/test';
import {
	createTestPerson,
	deleteTestPerson,
	gql,
} from '../shared/graphql-helpers';
import { genId, saveChanges } from '../shared/ui-helpers';

async function fetchNames(page: Page, personId: string) {
	const { people } = await gql(
		page,
		`query ($id: ID!) {
			people(where: { id: { eq: $id } }) {
				firstname lastname
				other_names { ... on AlternatePersonName { firstname lastname description } }
			}
		}`,
		{ id: personId },
	);
	return people[0];
}

test.describe('Person other names', () => {
	let personId: string;

	test.afterEach(async ({ page }) => {
		await deleteTestPerson(page, personId);
	});

	test('add an other name, edit it, then set it as current to swap it with the current name', async ({
		page,
	}) => {
		const original = `เดิม${genId(test.info().workerIndex)}`;
		personId = (
			await createTestPerson(page, { firstname: original, lastname: 'ทดสอบ' })
		).id;

		await page.goto(`people/${personId}`);
		const firstnames = page.getByLabel('Firstname (Thai)*');
		await expect(firstnames.first()).toHaveValue(original);

		await page.getByRole('button', { name: 'Add Other Name' }).click();
		await page.getByRole('button', { name: 'Save Changes' }).click();
		await expect(
			page.locator('[role="alert"].bx--toast-notification'),
		).toContainText('Other Names (Firstname, Lastname)');

		await firstnames.nth(1).fill('ใหม่');
		await page.getByLabel('Lastname (Thai)*').nth(1).fill('ทดสอบ');
		await page.getByLabel('Description').fill('ชื่อก่อนเปลี่ยน');
		await saveChanges(page);
		await page.getByLabel('Description').fill('ชื่อก่อนสมรส');
		await saveChanges(page);

		expect(await fetchNames(page, personId)).toEqual({
			firstname: original,
			lastname: 'ทดสอบ',
			other_names: [
				{ firstname: 'ใหม่', lastname: 'ทดสอบ', description: 'ชื่อก่อนสมรส' },
			],
		});

		await page.getByRole('button', { name: 'Set as current' }).click();
		await expect(firstnames.first()).toHaveValue('ใหม่');
		await expect(firstnames.nth(1)).toHaveValue(original);
		await expect(page.getByLabel('Description')).toHaveValue('');
		await saveChanges(page);

		expect(await fetchNames(page, personId)).toEqual({
			firstname: 'ใหม่',
			lastname: 'ทดสอบ',
			other_names: [
				{ firstname: original, lastname: 'ทดสอบ', description: null },
			],
		});
	});
});
