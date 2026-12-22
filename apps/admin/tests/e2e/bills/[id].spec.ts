import { expect, test } from '@playwright/test';
import { gql } from '../shared/graphql-helpers';
import { confirmDeleteModal, saveChanges } from '../shared/ui-helpers';

const billFields = (title: string) =>
	`title: "${title}", lis_ids: [${Math.floor(Math.random() * 1e9)}], creator_type: POLITICIAN, classification: NORMAL_BILL, status: IN_PROGRESS`;

test('switching the main bill of a merge event moves the link to the picked bill', async ({
	page,
}) => {
	const title = `รวมร่าง${Date.now()}`;
	const { createBills } = await gql(
		page,
		`mutation {
			createBills(input: [{
				${billFields(title)}
				events: { BillMergeEvent: { create: [{ node: {
					total_merged_bills: 2, publish_status: UNPUBLISHED
					bills: { create: [{ node: { ${billFields(`${title}-อื่น`)} } }] }
				} }] } }
			}]) {
				bills { id events { ... on BillMergeEvent { id bills { id } } } }
			}
		}`,
	);
	const [bill] = createBills.bills;
	const [event] = bill.events as { id: string; bills: { id: string }[] }[];
	const otherBillId = event.bills.find((b) => b.id !== bill.id)!.id;

	await gql(
		page,
		`mutation ($billId: ID!, $eventId: ID!) {
			updateBills(
				where: { id: { eq: $billId } }
				update: { main_bill_merge_events: [{ connect: [{ where: { node: { id: { eq: $eventId } } } }] }] }
			) { bills { id } }
		}`,
		{ billId: bill.id, eventId: event.id },
	);

	await page.goto(`bills/${bill.id}`);
	await page.locator('.bx--table-expand__button').first().click();
	await page
		.locator(`label[for="merge-bill-${event.id}-${otherBillId}"]`)
		.click();
	await saveChanges(page);

	const { billMergeEvents, bills } = await gql(
		page,
		`query ($eventId: ID!, $billId: ID!) {
			billMergeEvents(where: { id: { eq: $eventId } }) { main_bill { id } main_bill_id }
			bills(where: { id: { eq: $billId } }) { main_bill_merge_events { id } }
		}`,
		{ eventId: event.id, billId: bill.id },
	);
	expect(billMergeEvents).toEqual([
		{ main_bill: { id: otherBillId }, main_bill_id: otherBillId },
	]);
	expect(bills).toEqual([{ main_bill_merge_events: [] }]);

	await gql(
		page,
		`mutation ($billIds: [ID!]!, $eventId: ID!) {
			deleteBills(where: { id: { in: $billIds } }) { nodesDeleted }
			deleteBillMergeEvents(where: { id: { eq: $eventId } }) { nodesDeleted }
		}`,
		{ billIds: [bill.id, otherBillId], eventId: event.id },
	);
});

test('clearing the matched vote event of a bill vote event unlinks it', async ({
	page,
}) => {
	const title = `ล้างการลงมติ${Date.now()}`;
	const { createBills } = await gql(
		page,
		`mutation {
			createBills(input: [{
				${billFields(title)}
				events: { BillVoteEvent: { create: [{ node: {
					start_date: "2024-01-01", publish_status: UNPUBLISHED
					vote_events: { create: [{ node: {
						title: "${title}", start_date: "2024-01-01", end_date: "2024-01-01", publish_status: UNPUBLISHED
					} }] }
				} }] } }
			}]) {
				bills { id events { ... on BillVoteEvent { id vote_events { id } } } }
			}
		}`,
	);
	const [bill] = createBills.bills;
	const [event] = bill.events as {
		id: string;
		vote_events: { id: string }[];
	}[];

	await page.goto(`bills/${bill.id}`);
	await page.locator('.bx--table-expand__button').first().click();
	await page.getByRole('button', { name: 'Clear selection' }).click();
	await saveChanges(page);

	const { billVoteEvents } = await gql(
		page,
		`query ($id: ID!) { billVoteEvents(where: { id: { eq: $id } }) { vote_events { id } } }`,
		{ id: event.id },
	);
	expect(billVoteEvents).toEqual([{ vote_events: [] }]);

	await gql(
		page,
		`mutation ($billId: ID!, $eventId: ID!, $voteEventId: ID!) {
			deleteBills(where: { id: { eq: $billId } }) { nodesDeleted }
			deleteBillVoteEvents(where: { id: { eq: $eventId } }) { nodesDeleted }
			deleteVoteEvents(where: { id: { eq: $voteEventId } }) { nodesDeleted }
		}`,
		{
			billId: bill.id,
			eventId: event.id,
			voteEventId: event.vote_events[0].id,
		},
	);
});

test('a vote event already linked to another bill can still be picked', async ({
	page,
}) => {
	const title = `ลงมติหลายร่าง${Date.now()}`;
	const { createBills } = await gql(
		page,
		`mutation {
			createBills(input: [
				{
					${billFields(`${title}-ก`)}
					events: { BillVoteEvent: { create: [{ node: {
						start_date: "2024-01-01", publish_status: UNPUBLISHED
						vote_events: { create: [{ node: {
							title: "${title}", start_date: "2024-01-01", end_date: "2024-01-01", publish_status: UNPUBLISHED
						} }] }
					} }] } }
				}
				{
					${billFields(`${title}-ข`)}
					events: { BillVoteEvent: { create: [{ node: {
						start_date: "2024-01-01", publish_status: UNPUBLISHED
					} }] } }
				}
			]) {
				bills { id events { ... on BillVoteEvent { id vote_events { id } } } }
			}
		}`,
	);
	const [linkedBill, otherBill] = createBills.bills;
	const [linkedEvent] = linkedBill.events as {
		id: string;
		vote_events: { id: string }[];
	}[];
	const [otherEvent] = otherBill.events as { id: string }[];
	const voteEventId = linkedEvent.vote_events[0].id;

	await page.goto(`bills/${otherBill.id}`);
	await page.locator('.bx--table-expand__button').first().click();
	const option = page.locator(
		`label[for="vote-event-selection-${otherEvent.id}-${voteEventId}"]`,
	);
	await expect(
		option.getByRole('link', {
			name: 'ดูร่างกฏหมายที่เชื่อมกับการลงมตินี้ไปแล้ว',
		}),
	).toHaveAttribute('href', `/admin/bills/${linkedBill.id}`);
	await option.getByText(title).click();
	await saveChanges(page);

	const { voteEvents } = await gql(
		page,
		`query ($id: ID!) { voteEvents(where: { id: { eq: $id } }) { bill_vote_events { id } } }`,
		{ id: voteEventId },
	);
	expect(
		voteEvents[0].bill_vote_events.map(({ id }: { id: string }) => id).sort(),
	).toEqual([linkedEvent.id, otherEvent.id].sort());

	await gql(
		page,
		`mutation ($billIds: [ID!]!, $eventIds: [ID!]!, $voteEventId: ID!) {
			deleteBills(where: { id: { in: $billIds } }) { nodesDeleted }
			deleteBillVoteEvents(where: { id: { in: $eventIds } }) { nodesDeleted }
			deleteVoteEvents(where: { id: { eq: $voteEventId } }) { nodesDeleted }
		}`,
		{
			billIds: [linkedBill.id, otherBill.id],
			eventIds: [linkedEvent.id, otherEvent.id],
			voteEventId,
		},
	);
});

test('picking an event start date fills the end date, which can then be cleared as ongoing', async ({
	page,
}) => {
	const { createBills } = await gql(
		page,
		`mutation {
			createBills(input: [{
				${billFields(`ล้างวันที่${Date.now()}`)}
				events: { BillEnactEvent: { create: [{ node: { publish_status: UNPUBLISHED } }] } }
			}]) {
				bills { id events { ... on BillEnactEvent { id } } }
			}
		}`,
	);
	const [bill] = createBills.bills;
	const [event] = bill.events as { id: string }[];

	await page.goto(`bills/${bill.id}`);
	await page.locator('.bx--table-expand__button').first().click();
	await page.getByLabel('Start Date').click();
	await page
		.locator(
			'.flatpickr-calendar.open .flatpickr-day:not(.prevMonthDay):not(.nextMonthDay)',
		)
		.first()
		.click();
	const startDate = await page.getByLabel('Start Date').inputValue();
	await expect(page.getByLabel('End Date')).toHaveValue(startDate);

	await page.getByLabel('End Date').click();
	await page.getByLabel('End Date').press('Delete');
	await expect(page.getByLabel('End Date')).toHaveValue('');
	await saveChanges(page);

	const { billEnactEvents } = await gql(
		page,
		`query ($id: ID!) { billEnactEvents(where: { id: { eq: $id } }) { start_date end_date } }`,
		{ id: event.id },
	);
	expect(billEnactEvents).toEqual([{ start_date: startDate, end_date: null }]);

	await gql(
		page,
		`mutation ($billId: ID!, $eventId: ID!) {
			deleteBills(where: { id: { eq: $billId } }) { nodesDeleted }
			deleteBillEnactEvents(where: { id: { eq: $eventId } }) { nodesDeleted }
		}`,
		{ billId: bill.id, eventId: event.id },
	);
});

test('a deleted event can be undone, and is removed with its links on save', async ({
	page,
}) => {
	const { createBills } = await gql(
		page,
		`mutation {
			createBills(input: [{
				${billFields(`ลบเหตุการณ์${Date.now()}`)}
				events: {
					BillEnactEvent: { create: [{ node: {
						start_date: "2024-01-01", publish_status: UNPUBLISHED
						links: { create: [{ node: { url: "https://example.com", note: "ลิงก์" } }] }
					} }] }
					BillRejectEvent: { create: [{ node: { start_date: "2024-02-01", reject_reason: "ตกไป", publish_status: UNPUBLISHED } }] }
				}
			}]) {
				bills { id events { ... on BillEnactEvent { id links { id } } ... on BillRejectEvent { id } } }
			}
		}`,
	);
	const [bill] = createBills.bills;
	const events = bill.events as { id: string; links?: { id: string }[] }[];
	const enactEvent = events.find(({ links }) => links)!;
	const rejectEvent = events.find(({ links }) => !links)!;

	await page.goto(`bills/${bill.id}`);
	const enactRow = page
		.locator('tbody tr')
		.filter({ hasText: 'ประกาศเป็นกฎหมาย' });
	const saveButton = page.getByRole('button', { name: 'Save Changes' });
	await expect(saveButton).toBeDisabled();
	await enactRow.getByRole('button', { name: 'ลบ' }).click();
	await expect(enactRow).toHaveClass(/line-through/);
	await enactRow.getByRole('button', { name: 'เรียกคืน' }).click();
	await expect(enactRow).not.toHaveClass(/line-through/);
	await expect(saveButton).toBeDisabled();

	await enactRow.getByRole('button', { name: 'ลบ' }).click();
	await saveChanges(page, { confirmDeletion: true });

	const { billEnactEvents, billRejectEvents, links } = await gql(
		page,
		`query ($enactId: ID!, $rejectId: ID!, $linkId: ID!) {
			billEnactEvents(where: { id: { eq: $enactId } }) { id }
			billRejectEvents(where: { id: { eq: $rejectId } }) { id }
			links(where: { id: { eq: $linkId } }) { id }
		}`,
		{
			enactId: enactEvent.id,
			rejectId: rejectEvent.id,
			linkId: enactEvent.links![0].id,
		},
	);
	expect(billEnactEvents).toEqual([]);
	expect(billRejectEvents).toEqual([{ id: rejectEvent.id }]);
	expect(links).toEqual([]);

	await gql(
		page,
		`mutation ($billId: ID!, $eventId: ID!) {
			deleteBills(where: { id: { eq: $billId } }) { nodesDeleted }
			deleteBillRejectEvents(where: { id: { eq: $eventId } }) { nodesDeleted }
		}`,
		{ billId: bill.id, eventId: rejectEvent.id },
	);
});

test('deleting a merge event unlinks it when shared with another bill, and removes it otherwise', async ({
	page,
}) => {
	const title = `ลบรวม${Date.now()}`;
	const mergeEvent = (startDate: string, otherBill = '') =>
		`{ node: {
			start_date: "${startDate}", total_merged_bills: 2, publish_status: UNPUBLISHED
			${otherBill && `bills: { create: [{ node: { ${billFields(otherBill)} } }] }`}
		} }`;
	const { createBills } = await gql(
		page,
		`mutation {
			createBills(input: [{
				${billFields(title)}
				events: { BillMergeEvent: { create: [
					${mergeEvent('2024-01-01', `${title}-อื่น`)}
					${mergeEvent('2024-02-01')}
				] } }
			}]) {
				bills { id events { ... on BillMergeEvent { id bills { id } } } }
			}
		}`,
	);
	const [bill] = createBills.bills;
	const events = bill.events as { id: string; bills: { id: string }[] }[];
	const sharedEvent = events.find((e) => e.bills.length > 1)!;
	const ownEvent = events.find((e) => e.bills.length === 1)!;
	const otherBillId = sharedEvent.bills.find((b) => b.id !== bill.id)!.id;

	await gql(
		page,
		`mutation ($billId: ID!, $eventId: ID!) {
			updateBills(
				where: { id: { eq: $billId } }
				update: { main_bill_merge_events: [{ connect: [{ where: { node: { id: { eq: $eventId } } } }] }] }
			) { bills { id } }
		}`,
		{ billId: bill.id, eventId: sharedEvent.id },
	);

	await page.goto(`bills/${bill.id}`);
	const mergeRows = page.locator('tbody tr').filter({ hasText: 'รวมร่าง' });
	await mergeRows.nth(0).getByRole('button', { name: 'ลบ' }).click();
	await mergeRows.nth(1).getByRole('button', { name: 'ลบ' }).click();
	await page.getByRole('button', { name: 'Save Changes' }).click();
	await expect(page.locator('.save-deletion-modal')).toContainText(
		/permanently delete:\s*1 event\s*Saving will unlink this bill from:\s*1 merge event/,
	);
	await confirmDeleteModal(page, 'save-deletion-modal');
	await expect(
		page.locator('[role="alert"].bx--toast-notification'),
	).toContainText('เรียบร้อย');

	const { billMergeEvents } = await gql(
		page,
		`query ($ids: [ID!]!) {
			billMergeEvents(where: { id: { in: $ids } }) { id bills { id } main_bill { id } }
		}`,
		{ ids: [sharedEvent.id, ownEvent.id] },
	);
	expect(billMergeEvents).toEqual([
		{ id: sharedEvent.id, bills: [{ id: otherBillId }], main_bill: null },
	]);

	await gql(
		page,
		`mutation ($billIds: [ID!]!, $eventId: ID!) {
			deleteBills(where: { id: { in: $billIds } }) { nodesDeleted }
			deleteBillMergeEvents(where: { id: { eq: $eventId } }) { nodesDeleted }
		}`,
		{ billIds: [bill.id, otherBillId], eventId: sharedEvent.id },
	);
});
