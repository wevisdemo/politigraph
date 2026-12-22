<script setup lang="ts">
import {
	ApiKey16,
	Logout16,
	Settings16,
	UserAvatar24,
	UserMultiple16,
} from '@carbon/icons-vue';
import { ADMIN_NAVIGATIONS } from '~/constants/navigation';

const { signOut } = useAuthClientWithRouteGuard((user) => {
	username.value = user.name;
	email.value = user.email;
	role.value = user.role ?? '';
});

const router = useRouter();
const route = useRoute();
const username = ref('');
const email = ref('');
const role = ref('');
const showSettings = ref(false);

const signout = async () => {
	await signOut({
		fetchOptions: {
			onSuccess: () => {
				username.value = '';
				email.value = '';
				role.value = '';
				localStorage.setItem('isLogout', 'true');
				router.push('/login');
			},
		},
	});
};
</script>

<template>
	<ClientOnly>
		<cv-header aria-label="Header">
			<template #left-panels>
				<cv-side-nav
					id="side-nav"
					rail
					fixed
					class="border-r border-gray-200 shadow-lg"
				>
					<cv-side-nav-items>
						<cv-side-nav-link
							v-for="{ label, path } in ADMIN_NAVIGATIONS"
							:key="label"
							:href="`/admin/${path}`"
							:active="route.path.includes(path)"
						>
							{{ label }}
						</cv-side-nav-link>
					</cv-side-nav-items>
				</cv-side-nav>
			</template>
			<div class="flex items-center">
				<cv-header-menu-button
					v-show="username"
					aria-label="Header menu"
					aria-controls="side-nav"
				/>
				<cv-header-name href="/admin">
					<p class="text-black">
						WeVis <span class="font-bold">Politigraph Admin</span>
					</p>
				</cv-header-name>
			</div>
			<a
				v-if="role === 'admin'"
				href="/admin/change-log"
				class="bx--btn bx--btn--tertiary bx--btn--sm px-3! my-auto ml-auto text-xs"
			>
				Change log
			</a>
			<cv-overflow-menu v-if="username" flip-menu>
				<template #trigger>
					<UserAvatar24 />
				</template>
				<div class="p-4">
					<p class="text-sm">
						{{ username }}
					</p>

					<p class="text-xs text-[#525252]">
						{{ email }}
					</p>
				</div>
				<a href="/admin/api-keys">
					<cv-overflow-menu-item value="API Keys" class="flex items-center"
						>API Keys <ApiKey16 />
					</cv-overflow-menu-item>
				</a>
				<a v-if="role === 'admin'" href="/admin/users">
					<cv-overflow-menu-item value="Users" class="flex items-center"
						>Manage Users <UserMultiple16 />
					</cv-overflow-menu-item>
				</a>
				<cv-overflow-menu-item
					value="Settings"
					class="flex items-center"
					@click="showSettings = true"
				>
					Settings <Settings16 />
				</cv-overflow-menu-item>
				<cv-overflow-menu-item
					value="item 3"
					danger
					class="flex items-center"
					@click="signout"
				>
					Log out <Logout16 />
				</cv-overflow-menu-item>
			</cv-overflow-menu>
		</cv-header>
		<cv-modal
			:visible="showSettings"
			auto-hide-off
			primary-button-disabled
			disable-teleport
			size="sm"
			@modal-hide-request="showSettings = false"
		>
			<template #title> Account Settings </template>
			<template #content>
				<div class="mb-6">
					<p class="font-bold">Name</p>
					<p>{{ username }}</p>
				</div>
				<div class="mb-6">
					<p class="font-bold">Email</p>
					<p>{{ email }}</p>
				</div>
				<div class="mb-6">
					<p class="font-bold">Role</p>
					<p>{{ role }}</p>
				</div>
				<hr class="border-[#C6C6C6]" />
				<div class="mt-6">
					<p class="mb-1 font-bold">Password</p>
					<a href="/admin/change-password" class="text-xs">Change Password</a>
				</div>
			</template>
		</cv-modal>
	</ClientOnly>
	<div
		class="mt-12 flex h-full min-h-[calc(100dvh-3rem)] flex-col bg-neutral-100 p-3 md:p-6"
	>
		<slot />
	</div>
</template>
