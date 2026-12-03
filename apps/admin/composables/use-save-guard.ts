import { ref } from 'vue';
import type { useToastNotification } from './use-toast-notification';

/**
 * Runs a save routine at most once at a time and reports failures to the user.
 * When given an unsaved changes check, it also asks before leaving the page with unsaved changes.
 *
 * @param toast - Toast notification instance of the page owning the save button.
 * @param isDirty - Whether the page has changes that are not saved yet.
 * @returns The in-flight flag to disable the button with, and the guarded runner.
 */
export function useSaveGuard(
	toast: ReturnType<typeof useToastNotification>,
	isDirty?: () => boolean,
) {
	const isSaving = ref(false);

	const guardSave = async (save: () => Promise<unknown>) => {
		if (isSaving.value) return;

		isSaving.value = true;

		try {
			await save();
		} catch (error) {
			console.error('Failed to save changes:', error);
			toast.show({
				kind: 'warning',
				title: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
				subTitle: 'กรุณาลองใหม่อีกครั้ง',
			});
		} finally {
			isSaving.value = false;
		}
	};

	if (isDirty) {
		useEventListener('beforeunload', (event) => {
			if (isDirty()) event.preventDefault();
		});
		onBeforeRouteLeave(
			() =>
				!isDirty() ||
				window.confirm('มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?'),
		);
	}

	return { isSaving, guardSave };
}
