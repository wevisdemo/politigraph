<script lang="ts" setup>
import { InformationSquareFilled16, Launch16 } from '@carbon/icons-vue';
import { voteIssueCopy } from '~/constants/votes';
import {
	formatOrderRanges,
	type VoteIssue,
	type VoteIssueType,
} from '~/utils/votes';

const props = defineProps<{
	voteEventId: string;
	errors: VoteIssue[];
	warnings: VoteIssue[];
	notices: VoteIssue[];
	getActionLabel: (type: VoteIssueType, ids: string[]) => string | undefined;
}>();

defineEmits<{
	(e: 'action', payload: { type: VoteIssueType; ids: string[] }): void;
}>();

const uncountedTypes = new Set<VoteIssueType>([
	'COUNT_MISMATCHED',
	'VOTE_RESULT_NOT_COMPLETED',
	'UNPUBLISHED',
]);

const { origin } = useRequestURL();

const issueGroups = computed(() => {
	const issues = [
		...props.errors.map((issue) => ({ ...issue, kind: 'error' })),
		...[...props.warnings, ...props.notices].map((issue) => ({
			...issue,
			kind: 'warning',
		})),
	];

	return (Object.keys(voteIssueCopy) as VoteIssueType[]).flatMap((type) => {
		const typeIssues = issues.filter((issue) => issue.type === type);
		if (!typeIssues.length) return [];

		const { title, description } = voteIssueCopy[type];
		return [
			{
				kind: typeIssues[0]!.kind,
				type,
				title: uncountedTypes.has(type)
					? title
					: `${typeIssues.length} ${title}`,
				subTitle:
					type === 'MISSING_ORDER_NUMBER'
						? `${description} ${formatOrderRanges(typeIssues.flatMap(({ order }) => order ?? []))}`
						: description,
				ids: typeIssues.flatMap(({ id }) => id ?? []),
			},
		];
	});
});

const reOcrIssueUrl = computed(
	() =>
		`https://github.com/wevisdemo/politigraph/issues/new?${new URLSearchParams({
			template: 're-ocr.yml',
			'vote-event-url': `${origin}/admin/vote-events/${props.voteEventId}`,
		})}`,
);
</script>

<template>
	<div class="flex flex-col">
		<p v-if="issueGroups.length" class="mb-2 flex items-center gap-1 text-sm">
			<InformationSquareFilled16 class="shrink-0" />
			หากพบรายชื่อตกหล่นเกิน 15 คน หรือข้อมูลจำนวนมากไม่ตรงกับเอกสารต้นฉบับ
			ทำให้ยากต่อการแก้ไข
			<a
				:href="reOcrIssueUrl"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-1"
			>
				แจ้ง OCR มตินี้ใหม่ <Launch16 />
			</a>
		</p>
		<cv-inline-notification
			v-for="{ kind, type, title, subTitle, ids } in issueGroups"
			:key="type"
			class="mb-2 mt-0 pr-2"
			low-contrast
			hide-close-button
			:kind
			:title
			:sub-title
			:action-label="getActionLabel(type, ids)"
			@action="$emit('action', { type, ids })"
		/>
	</div>
</template>
