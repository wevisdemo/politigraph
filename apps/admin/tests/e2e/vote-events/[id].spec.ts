import { expect, test } from '@playwright/test';
import { gql } from '../shared/graphql-helpers';
import { genId, saveChanges } from '../shared/ui-helpers';
import { createVoteEventWithVotes, deleteVoteEvent } from './helpers';

test.describe('Vote Event Detail', () => {
	const seededVoteEventIds: string[] = [];

	test.afterEach(async ({ page }) => {
		for (const id of seededVoteEventIds) {
			await deleteVoteEvent(page, id);
		}
		seededVoteEventIds.length = 0;
	});

	test('edit vote event details', async ({ page }) => {
		const uniqueId = genId(test.info().workerIndex);
		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Test Edit Details ${uniqueId}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}`);
		const titleInput = page.getByLabel('Title');
		await expect(titleInput).toHaveValue(/Test Edit Details/);
		await titleInput.fill(`Updated Title ${uniqueId}`);
		await page.getByLabel('Nickname').fill('Test Nickname');
		await page.getByLabel('Description').fill('Test description text');
		await page.getByLabel('Classification').selectOption('MP_2');
		await page.evaluate(() =>
			[
				...document.querySelectorAll<
					HTMLInputElement & {
						_flatpickr?: { setDate(date: string, trigger: boolean): void };
					}
				>('input'),
			]
				.find((input) => input._flatpickr)!
				._flatpickr!.setDate('2024-02-02', true),
		);

		await saveChanges(page, { button: 'Save', toast: 'บันทึก' });

		await page.reload();
		await expect(page.getByLabel('Classification')).toHaveValue('MP_2');
		const { voteEvents } = await gql(
			page,
			`query ($id: ID!) { voteEvents(where: { id: { eq: $id } }) { start_date end_date } }`,
			{ id: voteEventId },
		);
		expect(voteEvents).toEqual([
			{ start_date: '2024-02-02', end_date: '2024-02-02' },
		]);
	});

	test('show review alerts and set or clear vote result', async ({ page }) => {
		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Test Vote Result ${genId(test.info().workerIndex)}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}`);

		const reviewAlert = page
			.getByRole('alert')
			.filter({ hasText: 'Vote data needs review' });
		const errorDescription =
			'มตินี้จะยังไม่สามารถกดปุ่ม Published ได้จนกว่าจะแก้ไข ERROR ทั้งหมด';
		const resultAlert = page.getByText('Vote Result is not completed');
		const resultSelect = page.getByLabel('Vote Result');

		await expect(reviewAlert).toContainText(errorDescription);
		await expect(page.getByText('This item is unpublished')).toBeVisible();
		await expect(resultAlert).toBeVisible();
		await expect(page.getByText('ยังไม่ได้เลือก')).toBeVisible();

		await page
			.locator('div:has(h4:text("Vote Summary")) input[type="number"]')
			.first()
			.fill('1');
		await expect(reviewAlert).toBeVisible();
		await expect(reviewAlert).not.toContainText(errorDescription);

		const saveResult = async (value: string) => {
			await resultSelect.selectOption(value);
			await saveChanges(page, { button: 'Save', toast: 'บันทึก' });
			await page.reload();
			await expect(resultSelect).toHaveValue(value);
		};

		await saveResult('ผ่าน');
		await expect(resultAlert).toBeHidden();

		await saveResult('');
		await expect(resultAlert).toBeVisible();
		const { voteEvents } = await gql(
			page,
			`query ($id: ID!) { voteEvents(where: { id: { eq: $id } }) { result } }`,
			{ id: voteEventId },
		);
		expect(voteEvents).toEqual([{ result: null }]);
	});
});
