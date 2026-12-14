import { expect, test } from '@playwright/test';
import {
	createTestOrganization,
	createTestPerson,
	deleteTestOrganization,
	deleteTestPerson,
} from '../../shared/graphql-helpers';
import { genId, saveChanges } from '../../shared/ui-helpers';
import {
	createVoteEventWithVotes,
	DEFAULT_VOTE,
	deleteVoteEvent,
	editDropdown,
	editTextInput,
	fetchVote,
	fetchVoteCount,
	fetchVoteLinks,
	getVoteRow,
	selectInCell,
	VOTE_OPTIONS,
	waitForTable,
} from '../helpers';

const saveVotes = (
	page: Parameters<typeof saveChanges>[0],
	confirmDeletion = false,
) => saveChanges(page, { toast: 'Changes Saved', confirmDeletion });

test.describe('Votes Management', () => {
	const seededVoteEventIds: string[] = [];
	const seededPersonIds: string[] = [];
	const seededOrganizationIds: string[] = [];

	test.afterEach(async ({ page }) => {
		for (const id of seededVoteEventIds) {
			await deleteVoteEvent(page, id);
		}
		for (const id of seededPersonIds) {
			await deleteTestPerson(page, id);
		}
		for (const id of seededOrganizationIds) {
			await deleteTestOrganization(page, id);
		}
		seededVoteEventIds.length = 0;
		seededPersonIds.length = 0;
		seededOrganizationIds.length = 0;
	});

	test('update all vote fields and persist', async ({ page }) => {
		const { voteEventId, votes } = await createVoteEventWithVotes(
			page,
			`Test Edit All Fields ${genId(test.info().workerIndex)}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		const voteRow = getVoteRow(page, votes[0].id);
		await editTextInput(page, voteRow, 0, '5');
		await editTextInput(page, voteRow, 1, '999');
		await editDropdown(voteRow, 4, VOTE_OPTIONS.DISAGREE);

		await saveVotes(page);

		const refreshedRow = getVoteRow(page, votes[0].id);
		await expect(
			refreshedRow.locator('input[type="text"]').first(),
		).toHaveValue('5');
		await expect(refreshedRow.locator('input[type="text"]').nth(1)).toHaveValue(
			'999',
		);
		await expect(refreshedRow.locator('td').nth(4)).toContainText(
			VOTE_OPTIONS.DISAGREE,
		);
	});

	test('add multiple new vote rows', async ({ page }) => {
		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Test Add Vote ${genId(test.info().workerIndex)}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		await page.getByLabel('Number of votes to add').fill('60');
		await page.getByRole('button', { name: 'Add 60 Votes' }).click();

		const rows = page.locator('tr[data-value]:has(input[type="text"])');
		await expect(rows).toHaveCount(61);

		for (const [i, order] of ['2', '3'].entries()) {
			const newRow = rows.nth(i + 1);
			await editTextInput(page, newRow, 0, order);
			await editTextInput(page, newRow, 1, `00${order}`);
		}

		await saveVotes(page);
		expect(await fetchVoteCount(page, voteEventId)).toBe(61);
	});

	test('delete vote row', async ({ page }) => {
		const { voteEventId, votes } = await createVoteEventWithVotes(
			page,
			`Test Delete Vote ${genId(test.info().workerIndex)}`,
			[
				{ ...DEFAULT_VOTE },
				{
					...DEFAULT_VOTE,
					vote_order: '2',
					badge_number: '002',
					voter_name_raw: 'ทดสอบ สอง',
				},
			],
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		const firstRow = getVoteRow(page, votes[0].id);
		const deleteButton = firstRow.getByRole('button', { name: 'ลบ' });
		const undoButton = firstRow.getByRole('button', { name: 'เรียกคืน' });
		await deleteButton.click();
		await undoButton.click();
		await expect(firstRow).not.toHaveClass(/line-through/);
		await deleteButton.click();
		await expect(firstRow).toHaveClass(/line-through/);
		await expect(undoButton).toBeVisible();

		await saveVotes(page, true);
		expect(await fetchVoteCount(page, voteEventId)).toBe(1);
	});

	test('discard a new row deleted before saving', async ({ page }) => {
		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Test Discard New Vote ${genId(test.info().workerIndex)}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		await page.getByRole('button', { name: 'Add 1 Vote' }).click();

		const newRow = page
			.locator('tr[data-value]:has(input[type="text"])')
			.last();
		await editTextInput(page, newRow, 0, '2');
		await newRow.getByRole('button', { name: 'ลบ' }).click();
		await expect(newRow.getByRole('button', { name: 'เรียกคืน' })).toBeVisible();

		await saveVotes(page);
		expect(await fetchVoteCount(page, voteEventId)).toBe(1);
	});

	test('update voter name', async ({ page }) => {
		const uniqueId = genId(test.info().workerIndex);
		const personFirstname = 'ทดสอบ';
		const personLastname = `นามสกุล${uniqueId}`;
		const personFullName = `${personFirstname} ${personLastname}`;
		const invalidVoterName = 'ชื่อผิด นามสกุลผิด';

		const person = await createTestPerson(page, {
			firstname: personFirstname,
			lastname: personLastname,
		});
		seededPersonIds.push(person.id);

		const { voteEventId, votes } = await createVoteEventWithVotes(
			page,
			`Test Vote Event ${uniqueId}`,
			[{ ...DEFAULT_VOTE, voter_name_raw: invalidVoterName }],
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		const voteRow = getVoteRow(page, votes[0].id);
		const nameCell = voteRow
			.locator('td')
			.filter({ hasText: invalidVoterName });
		await expect(nameCell).toBeVisible();
		await nameCell.click();

		await voteRow.locator('input[role="combobox"]').fill(personFirstname);
		await page
			.locator(`.bx--list-box__menu-item:has-text("${personFullName}")`)
			.click();
		await voteRow.locator('td').first().click();

		await expect(
			voteRow.locator('td').filter({ hasText: personFullName }),
		).toBeVisible();

		await saveVotes(page);

		const refreshedRow = getVoteRow(page, votes[0].id);
		await expect(
			refreshedRow.locator('td').filter({ hasText: personFullName }),
		).toBeVisible();

		const voterName = (vote: { voter: { name: string } | null }) =>
			vote.voter?.name.replace(/\s+/g, ' ');

		const linkedVote = await fetchVote(page, votes[0].id);
		expect(voterName(linkedVote)).toBe(personFullName);
		expect(linkedVote.voter_name_raw).toBe(invalidVoterName);

		await editDropdown(refreshedRow, 4, VOTE_OPTIONS.DISAGREE);
		await saveVotes(page);

		await expect
			.poll(async () => (await fetchVote(page, votes[0].id)).option)
			.toBe(VOTE_OPTIONS.DISAGREE);
		const voteAfterOptionEdit = await fetchVote(page, votes[0].id);
		expect(voterName(voteAfterOptionEdit)).toBe(personFullName);
		expect(voteAfterOptionEdit.voter_name_raw).toBe(invalidVoterName);
	});

	test('link new votes to their voters and affiliations after failed and dropped responses, then switch them', async ({
		page,
	}) => {
		const uniqueId = genId(test.info().workerIndex);
		const [personA, personB] = await Promise.all(
			['ก', 'ข'].map((suffix) =>
				createTestPerson(page, {
					firstname: 'ทดสอบ',
					lastname: `${suffix}${uniqueId}`,
				}),
			),
		);
		seededPersonIds.push(personA!.id, personB!.id);
		const [partyA, partyB] = await Promise.all(
			['ก', 'ข'].map((suffix) =>
				createTestOrganization(
					page,
					`พรรค${suffix}${uniqueId}`,
					'POLITICAL_PARTY',
				),
			),
		);
		seededOrganizationIds.push(partyA!.id, partyB!.id);

		const { voteEventId, votes } = await createVoteEventWithVotes(
			page,
			`Test Link Votes ${uniqueId}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		const deletedRow = getVoteRow(page, votes[0]!.id);
		await deletedRow.getByRole('button', { name: 'ลบ' }).click();
		await page.getByLabel('Number of votes to add').fill('2');
		await page.getByRole('button', { name: 'Add 2 Votes' }).click();
		const rows = page.locator(
			'tr[data-value]:has(input[type="text"]:read-write)',
		);
		for (const [i, voterLastname] of [
			`ก${uniqueId}`,
			`ข${uniqueId}`,
		].entries()) {
			const row = rows.nth(i);
			await editTextInput(page, row, 0, `${i + 2}`);
			await editTextInput(page, row, 1, `00${i + 2}`);
			await selectInCell(page, row, 2, voterLastname);
			await selectInCell(page, row, 3, partyA!.name);
		}

		let voterLinking: 'fail' | 'dropOneResponse' | 'pass' = 'fail';
		let failedRequestCount = 0;
		await page.route('**/graphql', async (route) => {
			if (
				voterLinking === 'pass' ||
				!route.request().postData()?.includes('updatePeople')
			) {
				return route.continue();
			}
			if (voterLinking === 'dropOneResponse') {
				voterLinking = 'pass';
				await route.fetch();
			}
			failedRequestCount++;
			return route.abort();
		});

		await saveChanges(page, {
			toast: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
			confirmDeletion: true,
		});
		expect(failedRequestCount).toBeGreaterThanOrEqual(3);
		await expect(rows).toHaveCount(2);
		await expect(deletedRow).toHaveClass(/line-through/);
		for (const [i, voterLastname] of [
			`ก${uniqueId}`,
			`ข${uniqueId}`,
		].entries()) {
			await expect(rows.nth(i).locator('td').nth(2)).toContainText(
				voterLastname,
			);
		}

		voterLinking = 'dropOneResponse';
		await saveVotes(page, true);
		expect(voterLinking).toBe('pass');

		const linksOf = async () =>
			Object.fromEntries(
				(await fetchVoteLinks(page, voteEventId)).map((vote) => [
					vote.vote_order,
					vote,
				]),
			);
		const created = await linksOf();
		expect(Object.keys(created).sort()).toEqual(['2', '3']);
		expect(created['2']).toMatchObject({
			voter: { id: personA!.id, votesConnection: { totalCount: 1 } },
			voter_affiliation: {
				id: partyA!.id,
				member_votesConnection: { totalCount: 2 },
			},
		});
		expect(created['3']).toMatchObject({
			voter: { id: personB!.id, votesConnection: { totalCount: 1 } },
			voter_affiliation: { id: partyA!.id },
		});

		await page.unroute('**/graphql');
		const secondRow = getVoteRow(page, created['2']!.id);
		const thirdRow = getVoteRow(page, created['3']!.id);
		await selectInCell(page, secondRow, 2, `ข${uniqueId}`);
		await selectInCell(page, thirdRow, 2, `ก${uniqueId}`);
		await selectInCell(page, secondRow, 3, partyB!.name);
		await page.getByRole('button', { name: 'Save Changes' }).click();

		await expect.poll(linksOf).toMatchObject({
			'2': {
				voter: { id: personB!.id, votesConnection: { totalCount: 1 } },
				voter_affiliation: {
					id: partyB!.id,
					member_votesConnection: { totalCount: 1 },
				},
			},
			'3': {
				voter: { id: personA!.id, votesConnection: { totalCount: 1 } },
				voter_affiliation: {
					id: partyA!.id,
					member_votesConnection: { totalCount: 1 },
				},
			},
		});
	});

	test('show validation errors for invalid votes', async ({ page }) => {
		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Validation Test ${genId(test.info().workerIndex)}`,
			[
				DEFAULT_VOTE,
				{ ...DEFAULT_VOTE, vote_order: '2', badge_number: '002' },
				{
					...DEFAULT_VOTE,
					vote_order: '5',
					badge_number: '005',
					voter_name_raw: 'อีกคน ชื่อ',
				},
			],
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		await expect(page.getByText('2 Duplicate Votes')).toBeVisible();
		await expect(
			page
				.getByRole('alert')
				.filter({ hasText: '2 Duplicate Votes' })
				.getByRole('button', { name: 'Go to first at Row 1' }),
		).toBeVisible();
		await expect(page.getByText('2 Missing Order Number')).toBeVisible();
		await expect(page.getByText('ขาดผู้ลงมติลำดับที่ 3-4')).toBeVisible();
		await expect(page.getByText('3 Unrecognized Voter Names')).toBeVisible();
		await expect(page.getByText('3 Unrecognized Affiliations')).toBeVisible();
		await expect(page.getByText('Vote Result is not completed')).toBeVisible();
		await expect(page.getByText('This item is unpublished')).toBeVisible();
		await expect(
			page.getByRole('button', { name: 'Publish', exact: true }),
		).toBeDisabled();

		const reOcrUrl = new URL(
			(await page
				.getByRole('link', { name: 'แจ้ง OCR มตินี้ใหม่' })
				.getAttribute('href'))!,
		);
		expect(reOcrUrl.searchParams.get('template')).toBe('re-ocr.yml');
		expect(reOcrUrl.searchParams.get('title')).toMatch(/^\[OCR ใหม่\] .+/);
		expect(reOcrUrl.searchParams.get('vote-event-url')).toMatch(
			new RegExp(`/admin/vote-events/${voteEventId}$`),
		);

		await expect(
			page.getByRole('link', { name: 'อ่านวิธีตรวจสอบข้อมูลการลงมติ' }),
		).toHaveAttribute(
			'href',
			/politigraphadmin#3f48d904e0de806498afe39930fc067f$/,
		);

		const backToTop = page.getByRole('button', { name: 'Back to top' });
		await page.setViewportSize({ width: 1280, height: 300 });
		await expect(backToTop).toBeHidden();
		await page.mouse.wheel(0, 700);
		await backToTop.click();
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
		await expect(backToTop).toBeHidden();
	});

	test('edit summary counts and vote result', async ({ page }) => {
		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Summary Test ${genId(test.info().workerIndex)}`,
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		await expect(
			page.getByRole('heading', { name: 'Vote Summary' }),
		).toBeVisible();

		const firstSummaryInput = page
			.locator('div:has(> h4:text("Vote Summary")) input[type="number"]')
			.first();
		const resultSelect = page.getByLabel('Vote Result');
		const resultAlert = page.getByText('Vote Result is not completed');
		await expect(resultAlert).toBeVisible();

		await firstSummaryInput.fill('5');
		await resultSelect.selectOption('ไม่ผ่าน');
		await expect(resultAlert).toBeHidden();
		await saveVotes(page);

		await page.reload();
		await waitForTable(page);
		await expect(firstSummaryInput).toHaveValue('5');
		await expect(resultSelect).toHaveValue('ไม่ผ่าน');
		await expect(resultAlert).toBeHidden();

		await resultSelect.selectOption('');
		await saveVotes(page);

		await page.reload();
		await waitForTable(page);
		await expect(resultSelect).toHaveValue('');
		await expect(resultAlert).toBeVisible();
	});

	test('open batch name correction modal', async ({ page }) => {
		const uniqueId = genId(test.info().workerIndex);

		const person = await createTestPerson(page, {
			firstname: 'ทดสอบ',
			lastname: `นามสกุล${uniqueId}`,
		});
		seededPersonIds.push(person.id);

		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Batch Name Test ${uniqueId}`,
			[{ ...DEFAULT_VOTE, voter_name_raw: 'ชื่อผิด นามสกุลผิด' }],
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		await page
			.getByRole('alert')
			.filter({ hasText: 'Unrecognized Voter Names' })
			.getByRole('button', { name: 'Review names' })
			.click();

		const modal = page.locator('.bx--modal.is-visible');
		await expect(modal).toBeVisible();
		await expect(modal).toContainText('Review Suggested Name Corrections');

		await expect(modal.getByText('ชื่อผิด นามสกุลผิด')).toBeVisible();
		await expect(modal.getByRole('checkbox')).toHaveCount(2);
		await expect(
			modal.getByRole('link', {
				name: 'ดูวิธีรับมือกรณีชื่อไม่ตรงกับ Suggested Name',
			}),
		).toHaveAttribute('href', /#40e8d904e0de80718cadf90ac92ca638$/);

		await modal.getByRole('button', { name: 'Cancel' }).click();
		await expect(modal).not.toBeVisible();
	});

	test('replace unrecognized affiliations with suggested corrections', async ({
		page,
	}) => {
		const uniqueId = genId(test.info().workerIndex);
		const party = await createTestOrganization(
			page,
			`พรรคแก้ไข${uniqueId}`,
			'POLITICAL_PARTY',
		);
		seededOrganizationIds.push(party!.id);

		const { voteEventId } = await createVoteEventWithVotes(
			page,
			`Affiliation Correction Test ${uniqueId}`,
			['1', '2', '3'].map((order) => ({
				...DEFAULT_VOTE,
				vote_order: order,
				badge_number: `00${order}`,
				voter_affiliation_raw: `พรรคแก้ไข ${uniqueId}`,
			})),
		);
		seededVoteEventIds.push(voteEventId);

		await page.goto(`/vote-events/${voteEventId}/votes`);
		await waitForTable(page);

		const affiliationAlert = page
			.getByRole('alert')
			.filter({ hasText: 'Unrecognized Affiliations' });
		await expect(affiliationAlert).toContainText('3 Unrecognized Affiliations');
		await affiliationAlert
			.getByRole('button', { name: 'Review names' })
			.click();

		const modal = page.locator('.bx--modal.is-visible');
		await expect(modal).toContainText(
			'Review Suggested Affiliation Corrections',
		);
		await expect(
			modal.getByRole('link', {
				name: 'ดูวิธีรับมือกรณีชื่อไม่ตรงกับ Suggested Affiliation',
			}),
		).toHaveAttribute('href', /#40e8d904e0de80fe8d11edf816ab77e2$/);

		const thirdRow = modal
			.locator('tr')
			.filter({ has: page.getByRole('cell', { name: '3', exact: true }) });
		await expect(thirdRow).toContainText(party!.name);
		await thirdRow.locator('.bx--checkbox-label').click();
		await expect(thirdRow.getByRole('checkbox')).not.toBeChecked();

		await modal.getByRole('button', { name: 'Replace 2 selections' }).click();
		await expect(modal).not.toBeVisible();
		await expect(affiliationAlert).toContainText('1 Unrecognized Affiliations');

		await saveVotes(page);
		await expect(affiliationAlert).toContainText('1 Unrecognized Affiliations');

		const links = await fetchVoteLinks(page, voteEventId);
		expect(
			Object.fromEntries(
				links.map((vote) => [vote.vote_order, vote.voter_affiliation?.id]),
			),
		).toEqual({ '1': party!.id, '2': party!.id, '3': undefined });
	});
});
