import type { PublishStatus } from '@politigraph/graphql/genql';

export const publishStatusTextClass: Partial<Record<PublishStatus, string>> = {
	ERROR: 'text-[#DA1E28]',
	PUBLISHED: 'text-[#158236]',
};
