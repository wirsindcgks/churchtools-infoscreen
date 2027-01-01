import { onBeforeUnmount, shallowRef, type Ref } from 'vue';
import type { AlertDoc } from '../model/schema';
import type { ScreenRepository } from '../store/screen-repository';

const ALERT_REFRESH_MS = 60_000;

/**
 * The stored immediate alert (Plan.md 160), whether its time is over or not – reloaded every minute while the page stands,
 * so that a second designer sees what runs. A failure keeps the last one. Without a repository yet, a reload does nothing.
 */
export function useAlert(repository: Ref<ScreenRepository | null>) {
    const alert = shallowRef<AlertDoc | null>(null);

    async function refreshAlert(): Promise<void> {
        if (!repository.value) return;
        try {
            alert.value = await repository.value.loadAlert();
        } catch (error) {
            console.warn('Die Sofortmeldung konnte nicht gelesen werden:', error);
        }
    }

    const timer = setInterval(() => void refreshAlert(), ALERT_REFRESH_MS);
    onBeforeUnmount(() => clearInterval(timer));

    return { alert, refreshAlert };
}
