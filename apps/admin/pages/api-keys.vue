<script setup lang="ts">
import { Save16, TrashCan16 } from '@carbon/icons-vue';
import { useForm } from '@tanstack/vue-form';

definePageMeta({
	layout: 'admin-layout',
});

useHead({
	title: 'API Keys | Politigraph Admin',
});

const { apiKey } = useAuthClient();
const createdKey = ref('');
const keyToDelete = ref<{ id: string; name: string | null } | null>(null);

const {
	data: apiKeys,
	status,
	refresh,
} = await useLazyAsyncData(() =>
	apiKey.list({ query: { sortBy: 'createdAt', sortDirection: 'desc' } }),
);

const Form = useForm({
	defaultValues: {
		name: '',
	},
	onSubmit: async ({ value }) => {
		const { data, error } = await apiKey.create({
			name: value.name,
		});

		if (!error) {
			createdKey.value = data.key;
			value.name = '';
			refresh();
		}
	},
});

const deleteKey = async () => {
	if (!keyToDelete.value) return;
	await apiKey.delete({ keyId: keyToDelete.value.id });
	keyToDelete.value = null;
	refresh();
};
</script>

<template>
	<div class="flex justify-center">
		<div class="mx-auto w-full max-w-2xl">
			<cv-data-table-skeleton v-if="status === 'pending'" title="API Keys" />
			<div v-else-if="apiKeys?.data" class="flex flex-col gap-4">
				<cv-data-table
					title="API Keys"
					helper-text="ใช้สำหรับเพิ่ม แก้ไข หรือลบข้อมูลผ่าน GraphQL API โดยแนบ Header 'x-api-key' ไปกับ Request"
				>
					<template #headings>
						<cv-data-table-heading heading="Name" />
						<cv-data-table-heading heading="Created On" /><cv-data-table-heading
							heading="Actions"
						/>
					</template>
					<template #data>
						<cv-data-table-row
							v-for="key in apiKeys.data.apiKeys"
							:key="key.id"
							:value="key.id"
						>
							<cv-data-table-cell>
								{{ key.name }} </cv-data-table-cell><cv-data-table-cell>
								{{ key.createdAt.toLocaleDateString() }} </cv-data-table-cell
							><cv-data-table-cell>
								<UiIconButton
									size="sm"
									label="Delete"
									kind="danger--ghost"
									tip-position="left"
									:icon="TrashCan16"
									@click="keyToDelete = key"
								/>
							</cv-data-table-cell>
						</cv-data-table-row>
					</template>
				</cv-data-table>
				<p
					v-if="apiKeys.data.total === 0"
					class="text-center text-sm opacity-50"
				>
					No API keys found
				</p>

				<form
					class="flex flex-row items-end gap-2"
					@submit.prevent.stop="Form.handleSubmit"
				>
					<Form.Field name="name">
						<template #default="{ field }">
							<cv-text-input
								label="Create a new key"
								placeholder="Key name"
								:name="field.name"
								:model-value="field.state.value"
								@update:model-value="field.handleChange"
							/>
						</template>
					</Form.Field>
					<cv-button :icon="Save16" type="submit"> Create </cv-button>
				</form>
			</div>
		</div>
		<ClientOnly>
			<cv-modal
				:visible="createdKey.length > 0"
				@modal-hidden="createdKey = ''"
				@primary-click="createdKey = ''"
			>
				<template #title> API Key was created </template>
				<template #content>
					<div class="flex flex-col gap-2 overflow-hidden">
						<p>The key will be shown only once! Keep it in the safe place.</p>
						<cv-code-snippet kind="multiline" light copy-feedback="Copied">
							{{ createdKey }}
						</cv-code-snippet>
						<h6>Usage</h6>

						<p>
							Add <span class="text-red-700">x-api-key: KEY_VALUE</span> header
							to the request
						</p>
					</div>
				</template>
				<template #primary-button> OK </template>
			</cv-modal>
			<UiDeleteModal
				class="delete-api-key-modal"
				:visible="keyToDelete !== null"
				title="Delete this API key?"
				:name="keyToDelete?.name"
				@confirm="deleteKey"
				@cancel="keyToDelete = null"
			/>
		</ClientOnly>
	</div>
</template>
