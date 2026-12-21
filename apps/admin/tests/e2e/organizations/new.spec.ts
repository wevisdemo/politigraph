import { expect, test } from '@playwright/test';
import { deleteTestOrganization, gql } from '../shared/graphql-helpers';
import { genId, saveChanges } from '../shared/ui-helpers';
import { waitForOrganizationDetail } from './helpers';

test.describe('New Organization', () => {
	test('creates an unpublished organization with a conventional id, then publishes it', async ({
		page,
	}) => {
		const term = genId(test.info().workerIndex);
		const id = `คณะรัฐมนตรี-${term}`;

		try {
			await page.goto('organizations/new');
			await waitForOrganizationDetail(page);
			await page.getByLabel('Name*').fill(`คณะรัฐมนตรี คณะที่ ${term}`);
			await page.getByLabel('Classification*').selectOption('CABINET');

			await saveChanges(page, { button: 'Create', toast: 'สร้างเรียบร้อย' });
			await page.waitForURL((url) =>
				decodeURIComponent(url.pathname).endsWith(`/organizations/${id}`),
			);
			await waitForOrganizationDetail(page);
			await expect(page.getByText('This item is unpublished')).toBeVisible();

			await saveChanges(page, { button: 'Publish' });

			const { organizations } = await gql(
				page,
				`query ($id: ID!) { organizations(where: { id: { eq: $id } }) { publish_status } }`,
				{ id },
			);
			expect(organizations).toEqual([{ publish_status: 'PUBLISHED' }]);
		} finally {
			await deleteTestOrganization(page, id);
		}
	});
});
