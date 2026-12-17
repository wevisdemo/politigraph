import { expect, type Page } from '@playwright/test';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function gql<T = any>(
	page: Page,
	query: string,
	variables: Record<string, unknown> = {},
): Promise<T> {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: { query, variables },
	});
	expect(response.ok(), await response.text()).toBeTruthy();
	const body = await response.json();
	expect(body.errors, JSON.stringify(body.errors)).toBeUndefined();
	return body.data;
}

export async function createTestPerson(
	page: Page,
	person: { firstname: string; lastname: string },
) {
	const { createPeople } = await gql(
		page,
		`mutation ($firstname: String!, $lastname: String!) {
			createPeople(input: [{
				prefix: "นาย", firstname: $firstname, lastname: $lastname, publish_status: UNPUBLISHED
			}]) { people { id } }
		}`,
		person,
	);
	return createPeople.people[0] as { id: string };
}

export async function deleteTestPerson(page: Page, id: string) {
	await gql(
		page,
		`mutation ($id: ID!) { deletePeople(where: { id: { eq: $id } }) { nodesDeleted } }`,
		{ id },
	);
}

export async function createTestOrganization(
	page: Page,
	name: string,
	classification: string,
) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation CreateTestOrganization($id: ID!, $name: String!, $classification: OrganizationType!) {
					createOrganizations(
						input: [{ id: $id, name: $name, classification: $classification }]
					) {
						organizations { id name }
					}
				}
			`,
			variables: { id: crypto.randomUUID(), name, classification },
		},
	});

	expect(response.ok()).toBeTruthy();
	const data = await response.json();
	expect(data.errors, JSON.stringify(data.errors)).toBeUndefined();
	expect(data.data?.createOrganizations?.organizations).toHaveLength(1);

	return data.data.createOrganizations.organizations[0] as {
		id: string;
		name: string;
	};
}

export async function deleteTestOrganization(page: Page, id: string) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation DeleteTestOrganization($id: ID!) {
					deleteOrganizations(where: { id: { eq: $id } }) { nodesDeleted }
				}
			`,
			variables: { id },
		},
	});
	expect(response.ok(), `Failed to delete organization ${id}`).toBeTruthy();
}

export async function createTestPost(page: Page, role: string) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation CreateTestPost($role: String!) {
					createPosts(input: [{ role: $role }]) {
						posts { id role }
					}
				}
			`,
			variables: { role },
		},
	});

	expect(response.ok()).toBeTruthy();
	const data = await response.json();
	expect(data.errors, JSON.stringify(data.errors)).toBeUndefined();
	expect(data.data?.createPosts?.posts).toHaveLength(1);

	return data.data.createPosts.posts[0] as { id: string; role: string };
}

export async function deleteTestPost(page: Page, id: string) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation DeleteTestPost($id: ID!) {
					deletePosts(where: { id: { eq: $id } }) { nodesDeleted }
				}
			`,
			variables: { id },
		},
	});
	expect(response.ok(), `Failed to delete post ${id}`).toBeTruthy();
}

export async function linkPostToOrganization(
	page: Page,
	postId: string,
	orgId: string,
) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation LinkPostToOrg($postId: ID!, $orgId: ID!) {
					updateOrganizations(
						where: { id: { eq: $orgId } }
						update: {
							posts: {
								connect: [{ where: { node: { id: { eq: $postId } } } }]
							}
						}
					) { organizations { id } }
				}
			`,
			variables: { postId, orgId },
		},
	});

	expect(response.ok()).toBeTruthy();
	const data = await response.json();
	expect(data.errors, JSON.stringify(data.errors)).toBeUndefined();
}

export async function deleteTestLink(page: Page, id: string) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation DeleteTestLink($id: ID!) {
					deleteLinks(where: { id: { eq: $id } }) { nodesDeleted }
				}
			`,
			variables: { id },
		},
	});
	expect(response.ok(), `Failed to delete link ${id}`).toBeTruthy();
}

export async function createTestMembership(
	page: Page,
	memberId: string,
	postId: string,
	memberType: 'Person' | 'Organization' = 'Person',
	fields?: { start_date?: string; end_date?: string; order?: number },
) {
	const endDate = fields?.end_date ?? null;

	const { createMemberships } = await gql(
		page,
		`mutation CreateTestMembership($startDate: Date, $endDate: Date, $isCurrent: Boolean!, $order: Int) {
			createMemberships(input: [{ start_date: $startDate, end_date: $endDate, is_current: $isCurrent, order: $order }]) {
				memberships { id }
			}
		}`,
		{
			startDate: fields?.start_date ?? '2020-01-01',
			endDate,
			isCurrent: !endDate,
			order: fields?.order ?? null,
		},
	);
	const membership = createMemberships.memberships[0] as { id: string };

	const updateMember =
		memberType === 'Person' ? 'updatePeople' : 'updateOrganizations';
	await gql(
		page,
		`mutation ConnectTestMembership($id: ID!, $memberId: ID!, $postId: ID!) {
			${updateMember}(
				where: { id: { eq: $memberId } }
				update: { memberships: [{ connect: [{ where: { node: { id: { eq: $id } } } }] }] }
			) { info { relationshipsCreated } }
			updatePosts(
				where: { id: { eq: $postId } }
				update: { memberships: [{ connect: [{ where: { node: { id: { eq: $id } } } }] }] }
			) { info { relationshipsCreated } }
		}`,
		{ id: membership.id, memberId, postId },
	);

	return membership;
}

export async function deleteTestMembership(page: Page, id: string) {
	const response = await page.request.post('/graphql', {
		headers: { 'Content-Type': 'application/json' },
		data: {
			query: `
				mutation DeleteTestMembership($id: ID!) {
					deleteMemberships(where: { id: { eq: $id } }) { nodesDeleted }
				}
			`,
			variables: { id },
		},
	});
	expect(response.ok(), `Failed to delete membership ${id}`).toBeTruthy();
}
