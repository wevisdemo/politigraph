<script setup lang="ts">
import { Edit16, TrashCan16, Undo16 } from '@carbon/icons-vue';

const props = withDefaults(
	defineProps<{
		deleted: boolean;
		editable?: boolean;
		compact?: boolean;
	}>(),
	{ editable: true },
);

const emit = defineEmits<{ edit: []; delete: []; undo: [] }>();

const buttonClass = computed(() => (props.compact ? 'min-h-0 p-0' : 'p-0'));
</script>

<template>
	<div class="flex gap-2">
		<UiIconButton
			v-if="deleted"
			label="เรียกคืน"
			kind="ghost"
			:icon="Undo16"
			:class="buttonClass"
			@click="emit('undo')"
		/>
		<template v-else>
			<UiIconButton
				v-if="editable"
				label="แก้ไข"
				kind="ghost"
				:icon="Edit16"
				:class="buttonClass"
				@click="emit('edit')"
			/>
			<UiIconButton
				label="ลบ"
				kind="ghost"
				:icon="TrashCan16"
				:class="buttonClass"
				@click="emit('delete')"
			/>
		</template>
	</div>
</template>
