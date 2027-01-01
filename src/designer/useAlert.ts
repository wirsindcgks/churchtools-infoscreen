import { shallowRef, type Ref } from 'vue';
import type { AlertDoc } from '../model/schema';
import type { ScreenRepository } from '../store/screen-repository';

/**
 * The stored immediate alert (Plan.md 160), whether its time is over or not. It has no timer of its own: the pages hand
 * `refreshAlert` to `useHeartbeats`, which reads it ahead of the signs of life, so that a second designer sees what runs.
 * A failure keeps the last one. Without a repository yet, a reload does nothing.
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

    return { alert, refreshAlert };
}
