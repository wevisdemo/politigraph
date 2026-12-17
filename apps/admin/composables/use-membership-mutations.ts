import type {
	Membership,
	MembershipUpdateInput,
} from '@politigraph/graphql/genql';
import { RepresentativeLabel } from '~/types/membership';
import type { MembershipProp } from '~/types/membership';
import type { UpdateFields } from '~/utils/update-input';
import type { Ref } from 'vue';

const membershipFields = [
	'start_date',
	'end_date',
	'is_current',
	'order',
	'label',
	'province',
	'district_number',
	'list_number',
] as const satisfies UpdateFields<MembershipUpdateInput>;

type OriginalMembership = Partial<Membership> &
	Pick<MembershipProp, 'memberType' | 'mode'>;

export function useMembershipMutations(args: {
	memberType: 'Person' | 'Organization';
	memberId: Ref<string | undefined>;
	originalMemberships: Ref<OriginalMembership[] | null>;
}) {
	const graphqlClient = useGraphqlClient();

	const relinkMembership = async (
		action: 'connect' | 'disconnect',
		type: 'Person' | 'Organization' | 'Post',
		id: string | undefined,
		membershipId: string,
	) => {
		if (!id) return;
		const where = { where: { node: { id: { eq: membershipId } } } };
		const __args = {
			where: { id: { eq: id } },
			update: {
				memberships: [
					action === 'connect' ? { connect: [where] } : { disconnect: [where] },
				],
			},
		};
		const info = { relationshipsCreated: true };

		if (type === 'Post') {
			await graphqlClient.mutation({ updatePosts: { __args, info } });
		} else if (type === 'Person') {
			await graphqlClient.mutation({ updatePeople: { __args, info } });
		} else {
			await graphqlClient.mutation({ updateOrganizations: { __args, info } });
		}
	};

	const fetchMemberMemberships = async (
		type: 'Person' | 'Organization',
		id: string | undefined,
	) => {
		if (!id) return [];
		const query = {
			__args: { where: { id: { eq: id } } },
			memberships: {
				id: true,
				order: true,
				start_date: true,
				end_date: true,
				is_current: true,
			},
		};

		const [member] =
			type === 'Person'
				? (await graphqlClient.query({ people: query })).people
				: (await graphqlClient.query({ organizations: query })).organizations;

		return member?.memberships ?? [];
	};

	/**
	 * Picks the order of a membership added from outside its member's list, shifting the member's later memberships down by one
	 * @returns the order for the new membership
	 */
	const makeRoomForOrder = async (
		member: { type: 'Person' | 'Organization'; id: string | undefined },
		membership: MembershipProp,
	) => {
		const earliestFirst = (
			await fetchMemberMemberships(member.type, member.id)
		).toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0));
		const index = getInsertIndex(earliestFirst, membership);
		const later = earliestFirst.slice(index);

		if (later.length) {
			await graphqlClient.mutation({
				updateMemberships: {
					__args: {
						where: { id: { in: later.map(({ id }) => id) } },
						update: { order: { add: 1 } },
					},
					memberships: { id: true },
				},
			});
		}

		return (earliestFirst[index - 1]?.order ?? 0) + 1;
	};

	/**
	 * Moves up the later memberships of a member whose membership was deleted from outside its member's list
	 */
	const closeOrderGap = async ({
		member,
		memberType,
		order,
	}: OriginalMembership) => {
		if (!member?.id || !memberType || order == null) return;
		const later = (await fetchMemberMemberships(memberType, member.id)).filter(
			(m) => m.order != null && m.order > order,
		);
		if (!later.length) return;

		await graphqlClient.mutation({
			updateMemberships: {
				__args: {
					where: { id: { in: later.map(({ id }) => id) } },
					update: { order: { subtract: 1 } },
				},
				memberships: { id: true },
			},
		});
	};

	const buildMembershipMutations = (editableMemberships: MembershipProp[]) => {
		const remainingMemberships = editableMemberships.filter(
			(m) => m.mode !== 'deleted',
		);
		const activeMemberships = args.memberId.value
			? withRenumberedOrders(remainingMemberships.toSorted(byOrderDescending))
			: remainingMemberships;

		const changedMemberships = activeMemberships
			.filter((m) => {
				const orig = args.originalMemberships.value?.find((o) => o.id === m.id);
				if (!orig) return true;
				return (
					m.start_date !== orig.start_date ||
					m.end_date !== orig.end_date ||
					m.is_current !== orig.is_current ||
					m.order !== orig.order ||
					m.post?.id !== orig.post?.id ||
					m.post?.organization?.id !== orig.post?.organization?.id ||
					JSON.stringify(m.links) !== JSON.stringify(orig.links) ||
					m.member?.id !== orig.member?.id ||
					m.memberType !== orig.memberType
				);
			})
			.map(({ mode: _, ...rest }) => rest);

		const newMemberships = changedMemberships.filter(
			(m) => !args.originalMemberships.value?.find((o) => o.id === m.id),
		);
		const updatedMemberships = changedMemberships.filter((m) =>
			args.originalMemberships.value?.find((o) => o.id === m.id),
		);

		const deleteMemberships = getDeletedMemberships(
			args.originalMemberships.value ?? [],
			editableMemberships,
		);

		const deleteMembershipsById = (ids: string[]) =>
			graphqlClient.mutation({
				deleteMemberships: {
					__args: {
						where: { id: { in: ids } },
						delete: { links: [{}] },
					},
					nodesDeleted: true,
				},
			});

		const createMembership = async (membership: MembershipProp) => {
			const member = membership.member?.id
				? {
						type: membership.memberType || 'Person',
						id: membership.member.id,
					}
				: { type: args.memberType, id: args.memberId.value };
			const order =
				membership.order ?? (await makeRoomForOrder(member, membership));

			const { createMemberships } = await graphqlClient.mutation({
				createMemberships: {
					__args: {
						input: [
							{
								label: membership.label,
								...(membership.label === RepresentativeLabel.District
									? {
											district_number: membership.district_number,
											province: membership.province,
										}
									: membership.label === RepresentativeLabel.Partylist
										? { list_number: membership.list_number }
										: {}),
								start_date: membership.start_date,
								end_date: membership.end_date,
								is_current: membership.is_current,
								order,
								links: {
									create: membership.links.map(({ note, url }) => ({
										node: { note, url },
									})),
								},
							},
						],
					},
					memberships: { id: true },
				},
			});
			const membershipId = createMemberships.memberships[0]!.id;

			try {
				await Promise.all([
					relinkMembership('connect', member.type, member.id, membershipId),
					isNewPostId(membership.post.id)
						? undefined
						: relinkMembership(
								'connect',
								'Post',
								membership.post.id,
								membershipId,
							),
				]);
			} catch (error) {
				await deleteMembershipsById([membershipId]);
				throw error;
			}

			return membershipId;
		};

		const createdMembershipIds = new Map(
			newMemberships.map((membership) => [
				membership.id,
				createMembership(membership),
			]),
		);

		const createPost = async (
			{ organization, role }: MembershipProp['post'],
			memberships: MembershipProp[],
		) => {
			const newIds = await Promise.all(
				memberships.flatMap(({ id }) => createdMembershipIds.get(id) ?? []),
			);
			const ids = [
				...newIds,
				...memberships
					.filter(({ id }) => !createdMembershipIds.has(id))
					.map(({ id }) => id),
			];

			try {
				await graphqlClient.mutation({
					updateOrganizations: {
						__args: {
							where: { id: { eq: organization.id } },
							update: {
								posts: [
									{
										create: [
											{
												node: {
													role,
													memberships: {
														connect: [{ where: { node: { id: { in: ids } } } }],
													},
												},
											},
										],
									},
								],
							},
						},
						info: { nodesCreated: true },
					},
				});
			} catch (error) {
				if (newIds.length) await deleteMembershipsById(newIds);
				throw error;
			}

			await refreshNuxtData(ORGANIZATIONS_WITH_POSTS_KEY);
		};

		const toNewPostKey = ({ post }: MembershipProp) =>
			`${post.organization.id}:${post.id}`;
		const newPostMemberships = changedMemberships.filter(({ post }) =>
			isNewPostId(post.id),
		);
		const createdPosts = new Map(
			[
				...new Map(newPostMemberships.map((m) => [toNewPostKey(m), m.post])),
			].map(([key, post]) => [
				key,
				createPost(
					post,
					newPostMemberships.filter((m) => toNewPostKey(m) === key),
				),
			]),
		);

		return [
			...createdMembershipIds.values(),
			...createdPosts.values(),

			...deleteMemberships.map(async (membership) => {
				await graphqlClient.mutation({
					deleteMemberships: {
						__args: {
							where: { id: { eq: membership.id } },
							delete: { links: [{}] },
						},
						nodesDeleted: true,
						relationshipsDeleted: true,
					},
				});
				if (!args.memberId.value) await closeOrderGap(membership);
			}),

			...updatedMemberships.flatMap((membership) => {
				const originalMembership = args.originalMemberships.value?.find(
					(s) => s.id === membership.id,
				);

				const links = diffLinks(
					originalMembership?.links ?? [],
					membership.links ?? [],
				);
				const linkOperations = [
					...(links.create.length ? [{ create: links.create }] : []),
					...(links.deleteIds.length
						? [{ delete: nodeIdsWhere(links.deleteIds) }]
						: []),
					...links.updates.map(({ id, update: node }) => ({
						update: { where: { node: { id: { eq: id } } }, node },
					})),
				];
				const isDistrict = membership.label === RepresentativeLabel.District;
				const update = {
					...changedSets(
						originalMembership,
						{
							...membership,
							province: isDistrict ? membership.province : null,
							district_number: isDistrict ? membership.district_number : null,
							list_number:
								membership.label === RepresentativeLabel.Partylist
									? membership.list_number
									: null,
						},
						membershipFields,
					),
					links: linkOperations.length ? linkOperations : undefined,
				};

				const originalPostId = originalMembership?.post?.id;
				const currentPostId = membership.post?.id;
				const postChanged = currentPostId && currentPostId !== originalPostId;

				const originalMemberId = originalMembership?.member?.id;
				const currentMemberId = membership.member?.id;
				const memberChanged =
					currentMemberId && currentMemberId !== originalMemberId;

				return [
					...(hasChanges(update)
						? [
								graphqlClient.mutation({
									updateMemberships: {
										__args: { where: { id: { eq: membership.id } }, update },
										memberships: { id: true },
									},
								}),
							]
						: []),
					...(postChanged
						? [
								(
									createdPosts.get(toNewPostKey(membership)) ??
									relinkMembership(
										'connect',
										'Post',
										currentPostId,
										membership.id,
									)
								).then(() =>
									relinkMembership(
										'disconnect',
										'Post',
										originalPostId,
										membership.id,
									),
								),
							]
						: []),
					...(memberChanged
						? [
								relinkMembership(
									'connect',
									membership.memberType || args.memberType,
									currentMemberId,
									membership.id,
								).then(() =>
									relinkMembership(
										'disconnect',
										originalMembership?.memberType || args.memberType,
										originalMemberId,
										membership.id,
									),
								),
							]
						: []),
				];
			}),
		];
	};

	return { buildMembershipMutations };
}
