import type { PublishStatus } from '@politigraph/graphql/genql';
import type { useToastNotification } from './use-toast-notification';

/**
 * Flips an entity between published and unpublished, then reports success and reloads it.
 *
 * @param args.entity - Type of the entity to update.
 * @param args.getTarget - Current id and publish status of the entity.
 * @param args.toast - Toast notification instance of the page.
 * @param args.refresh - Reloads the entity after the update.
 * @returns The toggle routine, to run through `guardSave` so failures are reported.
 */
export function usePublishToggle(args: {
	entity: 'Person' | 'Organization' | 'VoteEvent';
	getTarget: () =>
		{ id: string; publish_status?: PublishStatus | null } | null | undefined;
	toast: ReturnType<typeof useToastNotification>;
	refresh: () => unknown;
}) {
	const graphqlClient = useGraphqlClient();

	return async () => {
		const target = args.getTarget();
		if (!target) return;

		const __args = {
			where: { id: { eq: target.id } },
			update: {
				publish_status: {
					set:
						target.publish_status === 'PUBLISHED'
							? ('UNPUBLISHED' as const)
							: ('PUBLISHED' as const),
				},
			},
		};

		const mutation = {
			Person: 'updatePeople',
			Organization: 'updateOrganizations',
			VoteEvent: 'updateVoteEvents',
		}[args.entity];

		await graphqlClient.mutation({ [mutation]: { __args, __typename: true } });

		args.toast.show({ kind: 'success', title: 'ข้อมูลถูกบันทึกเรียบร้อย' });
		await args.refresh();
	};
}
