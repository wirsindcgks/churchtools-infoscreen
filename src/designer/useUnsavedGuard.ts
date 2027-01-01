import { onBeforeUnmount } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { t } from '../i18n/designer';
import { useConfirm } from './useConfirm';

/**
 * Asks before unsaved changes go (Plan.md 161): on leaving the page – also by the browser's "Zurück" while a dialog is open – and, in the
 * browser's own words, on closing the tab. For a page or a dialog in it; ends with the component.
 */
export function useUnsavedGuard(dirty: () => boolean, message: string = t.editor.discardChanges): void {
    const { confirm } = useConfirm();
    onBeforeRouteLeave(async () => !dirty() || (await confirm({ message, confirmLabel: t.common.discard, danger: true })));
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
        if (dirty()) event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));
}
