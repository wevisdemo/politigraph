<script setup lang="ts">
import type { Vote } from '@politigraph/graphql/genql';
import type { AffiliationOption } from '~/composables/use-affiliation-options';
import type { PeopleOption } from '~/composables/use-people-options';
import { standardVoteOptions } from '~/constants/votes';

type EditableVoteFields = 'vote_order' | 'badge_number' | 'option';

const props = defineProps<{
	row: Pick<
		Vote,
		| 'id'
		| 'vote_order'
		| 'voter_name_raw'
		| 'voter_affiliation_raw'
		| 'option'
		| 'badge_number'
	>;
	index: number;
	total: number;
	activeColumn: number | null;
	rowClass: string;
	isNew: boolean;
	isDeleted: boolean;
	isVoterCellEdited: boolean;
	isAffiliationCellEdited: boolean;
	isOptionCellEdited: boolean;
	selectedVoterId: string;
	voterLabel: string;
	voterOptions?: PeopleOption[];
	selectedAffiliationId: string;
	affiliationLabel: string;
	affiliationOptions?: AffiliationOption[];
}>();

const emit = defineEmits<{
	(e: 'startEditing', rowId: string, columnId: number): void;
	(e: 'edited', rowColumnId: [string, EditableVoteFields]): void;
	(e: 'voterSelected', rowVoterId: [string, string]): void;
	(e: 'affiliationSelected', rowAffiliationId: [string, string]): void;
	(e: 'deleted', id: string): void;
	(e: 'undoDeleted', id: string): void;
}>();

const isLast = computed(() => props.index === props.total - 1);
const isBadgeMissing = computed(() => !props.row.badge_number && !props.isNew);
const isVoterInvalid = computed(
	() => !props.selectedVoterId && !props.isVoterCellEdited && !props.isNew,
);
const isAffiliationInvalid = computed(
	() =>
		!props.selectedAffiliationId &&
		!props.isAffiliationCellEdited &&
		!props.isNew,
);
</script>

<template>
	<cv-data-table-row
		:value="row.id"
		:data-last-row="isLast ? true : null"
		:class="rowClass"
		class="scroll-m-24"
	>
		<cv-data-table-cell @click="emit('startEditing', row.id, 0)">
			<cv-text-input
				v-model="row.vote_order"
				:readonly="isDeleted"
				placeholder="Enter Order No."
				type="text"
				style="background: transparent; border: none"
				@change="emit('edited', [row.id, 'vote_order'])"
			/>
		</cv-data-table-cell>
		<cv-data-table-cell @click="emit('startEditing', row.id, 1)">
			<div class="flex items-center">
				<cv-text-input
					v-model="row.badge_number"
					class="min-w-0 flex-1"
					:readonly="isDeleted"
					placeholder="Enter ID No."
					type="text"
					style="background: transparent; border: none"
					@change="emit('edited', [row.id, 'badge_number'])"
				/>
				<UiStatusIcon
					v-if="isBadgeMissing"
					kind="warning"
					tooltip="Missing ID number."
					class="mr-2"
				/>
			</div>
		</cv-data-table-cell>
		<cv-data-table-cell colspan="3" @click="emit('startEditing', row.id, 2)">
			<div v-if="activeColumn === 2">
				<cv-combo-box
					:model-value="selectedVoterId"
					:label="row.voter_name_raw || 'Select voter name'"
					:options="voterOptions ?? []"
					item-value-key="value"
					item-text-key="label"
					auto-filter
					auto-highlight
					@change="
						(voterId: string) => emit('voterSelected', [row.id, voterId])
					"
				/>
			</div>
			<div v-else class="flex items-center gap-2 pl-4">
				<p :class="{ 'text-[#707070]': !row.voter_name_raw }">
					{{ voterLabel || row.voter_name_raw || 'Select voter name' }}
				</p>
				<UiStatusIcon
					v-if="isVoterInvalid"
					kind="warning"
					tooltip="Invalid name. Select a voter from the list."
				/>
				<UiStatusIcon
					v-if="isVoterCellEdited"
					kind="unsaved"
					tooltip="Unsaved change"
				/>
			</div>
		</cv-data-table-cell>
		<cv-data-table-cell colspan="2" @click="emit('startEditing', row.id, 3)">
			<div v-if="activeColumn === 3">
				<cv-combo-box
					:model-value="selectedAffiliationId"
					:label="row.voter_affiliation_raw || 'Select organization'"
					:options="affiliationOptions ?? []"
					item-value-key="value"
					item-text-key="label"
					auto-filter
					auto-highlight
					@change="
						(affiliationId: string) =>
							emit('affiliationSelected', [row.id, affiliationId])
					"
				/>
			</div>
			<div v-else class="flex items-center gap-2 pl-4">
				<p
					:class="{
						'text-[#707070]': !affiliationLabel && !row.voter_affiliation_raw,
					}"
				>
					{{
						affiliationLabel ||
						row.voter_affiliation_raw ||
						'Select organization'
					}}
				</p>
				<UiStatusIcon
					v-if="isAffiliationInvalid"
					kind="warning"
					tooltip="Unlinked affiliation. Select an organization from the list."
				/>
				<UiStatusIcon
					v-if="isAffiliationCellEdited"
					kind="unsaved"
					tooltip="Unsaved change"
				/>
			</div>
		</cv-data-table-cell>
		<cv-data-table-cell @click="emit('startEditing', row.id, 4)">
			<div v-if="activeColumn === 4">
				<cv-dropdown
					v-model="row.option"
					:up="index >= total - 5"
					light
					@change="nextTick(() => emit('edited', [row.id, 'option']))"
				>
					<cv-dropdown-item
						v-for="item in standardVoteOptions"
						:key="`${item}`"
						:value="`${item}`"
					>
						{{ item }}
					</cv-dropdown-item>
				</cv-dropdown>
			</div>
			<div v-else class="flex flex-row items-center gap-2 pl-4">
				<div v-if="row.option">
					<p>{{ row.option }}</p>
					<UiStatusIcon
						v-if="!standardVoteOptions.includes(row.option)"
						kind="error"
						tooltip="Unexpected value"
					/>
				</div>
				<p v-else class="text-[#707070]">Chose...</p>
				<UiStatusIcon
					v-if="isOptionCellEdited"
					kind="unsaved"
					tooltip="Unsaved change"
				/>
			</div>
		</cv-data-table-cell>
		<cv-data-table-cell align="right">
			<UiStagedRowActions
				class="justify-end"
				:deleted="isDeleted"
				:editable="false"
				@delete="emit('deleted', row.id)"
				@undo="emit('undoDeleted', row.id)"
			/>
		</cv-data-table-cell>
	</cv-data-table-row>
</template>
