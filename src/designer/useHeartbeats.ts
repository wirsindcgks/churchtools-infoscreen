import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import type { HeartbeatDoc } from '../model/heartbeat';
import type { ScreenRepository } from '../store/screen-repository';

const ALIVE_REFRESH_MS = 60_000;
const ALIVE_FAST_MS = 10_000;

/**
 * The signs of life by screen slug (Plan.md 59), reloaded every minute while the page stands. `heartbeats` is
 * null while this person cannot see them or loading failed; `now` is the clock the pages compare with,
 * moved along with each reload. Without a repository yet, a reload does nothing. While `fast` says so – a screen
 * has yet to confirm the immediate alert (Plan.md 160) – they are reloaded every ten seconds. `before` is read ahead of
 * them each time: what they are compared with must not be older than they are.
 */
export function useHeartbeats(
    repository: Ref<ScreenRepository | null>,
    fast?: (heartbeats: Map<string, HeartbeatDoc> | null, now: Date) => boolean,
    before?: () => Promise<void>,
) {
    const heartbeats = ref<Map<string, HeartbeatDoc> | null>(null);
    const now = ref(new Date());

    /** A failure leaves the hint out without a message. */
    async function refreshHeartbeats(): Promise<void> {
        if (!repository.value) return;
        await before?.();
        heartbeats.value = await repository.value.listHeartbeats().catch(() => null);
        now.value = new Date();
    }

    let timer: ReturnType<typeof setInterval> | undefined;
    watch(
        () => !!fast?.(heartbeats.value, now.value),
        (quick) => {
            clearInterval(timer);
            timer = setInterval(() => void refreshHeartbeats(), quick ? ALIVE_FAST_MS : ALIVE_REFRESH_MS);
        },
        { immediate: true },
    );
    onBeforeUnmount(() => clearInterval(timer));

    return { heartbeats, now, refreshHeartbeats };
}
