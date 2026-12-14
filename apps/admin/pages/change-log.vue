<script setup lang="ts">
import { ArrowDown16, ArrowUp16, ChevronDown16 } from '@carbon/icons-vue';
import type {
	ChangeAction,
	ChangeLogGroup,
} from '@politigraph/graphql/change-log';
import dayjs from 'dayjs';
import { isEqual } from 'radash';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'Change Log | Politigraph Admin',
});

const PRESETS = [
	{ label: 'วันนี้', days: 1 },
	{ label: '7 วัน', days: 7 },
	{ label: '30 วัน', days: 30 },
];

const CAL_OPTIONS = { dateFormat: 'Y-m-d' };

type SortKey = 'type' | 'count';

const SORT_COLUMNS: { key: SortKey; label: string; class?: string }[] = [
	{ key: 'type', label: 'Node type', class: 'flex-1' },
	{ key: 'count', label: 'Count' },
];

const ACTION_TAGS: Record<ChangeAction, { label: string; kind: string }> = {
	added: { label: 'Added', kind: 'teal' },
	edited: { label: 'Edited', kind: 'gray' },
	removed: { label: 'Removed', kind: 'red' },
};

const config = useRuntimeConfig();
const { admin } = useAuthClient();

const toDateString = (date: dayjs.Dayjs) => date.format('YYYY-MM-DD');

const presetRange = (days: number) => ({
	startDate: toDateString(dayjs().subtract(days - 1, 'day')),
	endDate: toDateString(dayjs()),
});

const dateRange = ref(presetRange(1));

const activePresetDays = computed(
	() =>
		PRESETS.find(({ days }) => isEqual(presetRange(days), dateRange.value))
			?.days,
);

const selectedUserIds = ref<string[]>([]);

const { data: users, error: usersError } = await useLazyAsyncData(
	'change-log-users',
	async () => {
		const { data, error } = await admin.listUsers({
			query: { limit: 1000, sortBy: 'email' },
		});
		if (error || !data)
			throw new Error(error?.message || 'Failed to load users');
		selectedUserIds.value = data.users.map(({ id }) => id);
		return data.users;
	},
	{ server: false },
);

const {
	data: groups,
	status,
	error,
} = await useLazyAsyncData(
	'change-log',
	async () =>
		selectedUserIds.value.length
			? $fetch<ChangeLogGroup[]>(`${config.public.baseUrl}/audit-log`, {
					query: {
						from: dayjs(dateRange.value.startDate).toISOString(),
						to: dayjs(dateRange.value.endDate).add(1, 'day').toISOString(),
						userIds: selectedUserIds.value.join(','),
					},
					credentials: 'include',
				})
			: [],
	{
		watch: [
			() => dateRange.value.startDate,
			() => dateRange.value.endDate,
			selectedUserIds,
		],
		server: false,
	},
);

const total = computed(() =>
	(groups.value ?? []).reduce((sum, { count }) => sum + count, 0),
);

const sort = ref<{ key: SortKey; desc: boolean }>({
	key: 'count',
	desc: true,
});

const sortBy = (key: SortKey) => {
	sort.value = {
		key,
		desc: sort.value.key === key ? !sort.value.desc : key === 'count',
	};
};

const sortedGroups = computed(() => {
	const { key, desc } = sort.value;
	return (groups.value ?? []).toSorted(
		(a, b) =>
			(desc ? -1 : 1) *
				(key === 'count' ? a.count - b.count : a.type.localeCompare(b.type)) ||
			a.type.localeCompare(b.type),
	);
});
</script>

<template>
	<div class="mx-auto flex w-full max-w-7xl flex-col gap-6">
		<div class="flex flex-wrap items-start justify-between gap-6">
			<h1 class="text-4xl font-normal">Change Log</h1>
			<div class="flex flex-wrap items-end gap-4 bg-neutral-200 p-4">
				<cv-multi-select
					v-if="users"
					class="w-64"
					title="Changed by"
					label="Accounts"
					:options="
						users.map(({ id, email }) => ({
							label: email,
							value: id,
							name: email,
						}))
					"
					:model-value="selectedUserIds"
					@update:model-value="selectedUserIds = $event"
				/>
				<div class="bx--content-switcher w-64" role="tablist">
					<button
						v-for="{ label, days } in PRESETS"
						:key="days"
						type="button"
						role="tab"
						class="bx--content-switcher-btn"
						:class="{
							'bx--content-switcher--selected': activePresetDays === days,
						}"
						:aria-selected="activePresetDays === days"
						@click="dateRange = presetRange(days)"
					>
						<span class="bx--content-switcher__label mt-1 overflow-visible">{{
							label
						}}</span>
					</button>
				</div>
				<cv-date-picker
					kind="range"
					date-label="Start"
					date-end-label="End"
					:cal-options="CAL_OPTIONS"
					:model-value="dateRange"
					@update:model-value="dateRange = $event"
				/>
			</div>
		</div>

		<cv-inline-notification
			v-if="usersError || error"
			low-contrast
			hide-close-button
			kind="error"
			:title="(usersError ?? error)?.message || 'Failed to load change log'"
		/>
		<cv-data-table-skeleton
			v-else-if="status === 'pending' || !users"
			:columns="2"
		/>
		<template v-else>
			<p>
				<span class="font-semibold">{{ total.toLocaleString() }} nodes</span>
				changed by the selected accounts during the selected period.
			</p>
			<div class="bg-white">
				<div class="flex bg-neutral-200 text-sm font-semibold">
					<button
						v-for="column in SORT_COLUMNS"
						:key="column.key"
						type="button"
						class="flex cursor-pointer items-center gap-2 px-4 py-2 hover:bg-neutral-300"
						:class="[
							column.class,
							{ 'bg-neutral-300': sort.key === column.key },
						]"
						@click="sortBy(column.key)"
					>
						{{ column.label }}
						<component
							:is="sort.desc ? ArrowDown16 : ArrowUp16"
							v-if="sort.key === column.key"
							class="h-3"
						/>
					</button>
				</div>
				<p
					v-if="!groups?.length"
					class="p-4 text-center text-sm text-neutral-500"
				>
					No changes
				</p>
				<details
					v-for="group in sortedGroups"
					:key="group.type"
					open
					class="group border-b border-neutral-200"
				>
					<summary
						class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden"
					>
						<ChevronDown16 class="shrink-0 group-open:rotate-180" />
						{{ group.type }}
						<span class="ml-auto font-normal">
							{{ group.count.toLocaleString() }}
						</span>
					</summary>
					<template v-if="group.type === 'Vote'">
						<div
							v-for="entry in group.entries.toSorted(
								(a, b) =>
									dayjs(b.latestAt).valueOf() - dayjs(a.latestAt).valueOf(),
							)"
							:key="entry.id"
							class="ml-11 flex items-center gap-2 border-t border-neutral-200 py-3 pr-4 text-sm"
						>
							<ChangeLogTime :at="entry.latestAt" class="w-32 shrink-0" />
							<ChangeLogLabel :label="entry.label" />
							<span class="ml-auto">{{ entry.count.toLocaleString() }}</span>
						</div>
					</template>
					<details
						v-for="entry in group.entries"
						v-else
						:key="entry.id"
						open
						class="group/entry ml-11 border-t border-neutral-200 text-sm"
					>
						<summary
							class="flex cursor-pointer list-none items-center gap-3 py-3 pr-4 [&::-webkit-details-marker]:hidden"
						>
							<ChevronDown16 class="shrink-0 group-open/entry:rotate-180" />
							<ChangeLogLabel :label="entry.label" />
						</summary>
						<ul
							class="ml-7 flex flex-col gap-1.5 border-t border-neutral-200 py-2"
						>
							<li
								v-for="(action, index) in entry.actions"
								:key="index"
								class="flex flex-wrap items-center gap-2"
							>
								<ChangeLogTime :at="action.at" class="w-32" />
								<cv-tag
									:label="ACTION_TAGS[action.action].label"
									:kind="ACTION_TAGS[action.action].kind"
									size="sm"
									class="m-0 min-h-0 py-0.5"
								/>
								<span
									v-for="property in action.properties"
									:key="property"
									class="text-xs text-neutral-600"
								>
									{{ property }}
								</span>
							</li>
						</ul>
					</details>
				</details>
			</div>
		</template>
	</div>
</template>
