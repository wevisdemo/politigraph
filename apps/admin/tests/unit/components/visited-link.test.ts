import { mount } from '@vue/test-utils';
import VisitedLink from '~/components/ui/visited-link.vue';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';

const VISITED_CLASS = 'text-[#A8A8A8]';

const mountLink = (href: string) =>
	mount(VisitedLink, { props: { href }, slots: { default: 'Bill' } });

describe('VisitedLink', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	test('stays visited for 24 hours after a click, then drops it on the next visit', async () => {
		await mountLink('/admin/bills/1').trigger('click');
		expect(mountLink('/admin/bills/1').classes()).toContain(VISITED_CLASS);
		expect(mountLink('/admin/bills/2').classes()).not.toContain(VISITED_CLASS);

		vi.advanceTimersByTime(24 * 60 * 60 * 1000 - 1);
		expect(mountLink('/admin/bills/1').classes()).toContain(VISITED_CLASS);

		vi.advanceTimersByTime(1);
		expect(mountLink('/admin/bills/1').classes()).not.toContain(VISITED_CLASS);

		await mountLink('/admin/bills/2').trigger('auxclick', { button: 1 });
		await nextTick();
		expect(
			Object.keys(JSON.parse(localStorage.getItem('visited-links')!)),
		).toEqual(['/admin/bills/2']);
	});
});
