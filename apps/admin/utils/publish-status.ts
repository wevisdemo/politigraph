import type { PublishStatus } from '@politigraph/graphql/genql';

export const publishStatusTextClass: Partial<Record<PublishStatus, string>> = {
	ERROR: 'text-error',
	PUBLISHED: 'text-success',
};
