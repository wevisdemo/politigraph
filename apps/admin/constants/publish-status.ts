import {
	enumPublishStatus,
	type PublishStatus,
} from '@politigraph/graphql/genql';
import type { FilterOption } from '~/components/form/filter-options.vue';
import { publishStatusTextClass } from '~/utils/publish-status';

export const publishedFilterOption: FilterOption = {
	label: enumPublishStatus.PUBLISHED,
	value: enumPublishStatus.PUBLISHED,
	helperText: 'เผยแพร่',
	class: publishStatusTextClass.PUBLISHED,
};

export const unpublishedFilterOption: FilterOption = {
	label: enumPublishStatus.UNPUBLISHED,
	value: enumPublishStatus.UNPUBLISHED,
	helperText: 'ไม่พบ error แต่ไม่เผยแพร่',
};

export const publishStatusOptions: { label: string; value: PublishStatus }[] = [
	{ label: 'เผยแพร่', value: enumPublishStatus.PUBLISHED },
	{ label: 'ไม่เผยแพร่', value: enumPublishStatus.UNPUBLISHED },
];
