<script setup lang="ts">
import { InformationSquareFilled16 } from '@carbon/icons-vue';

interface BillMergeEventForm {
	id: string;
	main_bill?: { id: string } | null;
	bills?: {
		id: string;
		title?: string | null;
		creators?: ({ id: string; name: string } | null)[];
		links?: { note: string; url: string }[];
	}[];
}

const props = defineProps<{
	event: BillMergeEventForm;
	currentBillId: string;
}>();

const sortedBills = computed(() => {
	if (!props.event.bills) return [];
	return [...props.event.bills].sort((a, b) => {
		if (a.id === props.currentBillId) return -1;
		if (b.id === props.currentBillId) return 1;
		return 0;
	});
});

const emit = defineEmits<{
	update: [key: string, value: unknown];
}>();

const { origin } = useRequestURL();

const issueUrl = computed(() =>
	newIssueUrl({
		template: 'bill-merged-event.yml',
		title: `[ไม่พบตัวเลือกใน BillMergedEvent] ${props.event.bills?.find(({ id }) => id === props.currentBillId)?.title ?? ''}`,
		'bill-url': `${origin}/admin/bills/${props.currentBillId}`,
	}),
);
</script>

<template>
	<div class="flex flex-col gap-4">
		<cv-radio-group
			:legend-text="`Select main bill from ${event.bills?.length ?? 0} merged bills`"
			vertical
		>
			<FormRadioInputWithDetails
				v-for="bill in sortedBills"
				:key="bill.id"
				:value="bill.id"
				:name="`merge-bill-${event.id}`"
				:model-value="event.main_bill?.id ?? ''"
				@update:model-value="(id) => emit('update', 'main_bill', { id })"
			>
				<span>
					{{ bill.id === currentBillId ? '[ร่างนี้] ' : ''
					}}{{ bill.title ?? bill.id }}
				</span>
				<span v-if="bill.creators?.[0]?.name" class="text-sm text-neutral-500">
					เสนอโดย {{ bill.creators[0].name }}
				</span>
				<span class="flex flex-wrap gap-x-1 text-sm text-neutral-500">
					<a
						v-if="bill.id !== currentBillId"
						:href="`/admin/bills/${bill.id}`"
						target="_blank"
						class="underline hover:text-neutral-700"
					>
						ดูบน Admin
					</a>
					<template v-if="bill.id !== currentBillId && bill.links?.length"
						>,
					</template>
					<template v-for="(link, linkIndex) in bill.links" :key="link.url">
						<a
							:href="link.url"
							target="_blank"
							class="underline hover:text-neutral-700"
						>
							{{ link.note }}
						</a>
						<template v-if="linkIndex < (bill.links?.length ?? 0) - 1"
							>,
						</template>
					</template>
				</span>
			</FormRadioInputWithDetails>
		</cv-radio-group>
		<p class="flex items-center gap-1 text-sm">
			<InformationSquareFilled16 class="shrink-0" />
			หากไม่มีร่างกฎหมายให้เลือก
			<UiExternalLink :href="issueUrl">แจ้งปัญหา</UiExternalLink>
		</p>
	</div>
</template>
