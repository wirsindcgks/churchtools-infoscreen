import { computed, ref, watch, type Ref } from 'vue';
import { startOfZonedDay } from '../appointments/zoned';
import { fetchEventList } from '../ct/api';
import type { HeartbeatDoc } from '../model/heartbeat';
import { UPCOMING_DAYS } from '../player/timing';
import type { OwnEvents } from './alive';

const REFRESH_MS = 10 * 60_000;

/**
 * The events this person sees, per calendar (Plan.md 156): what a screen that sees none is compared with. An empty list alone proves
 * nothing – there may be no events, or the screen may not read them. Asked only while a screen reports a calendar without events, again
 * every ten minutes; `null` = not asked or not readable, then nothing is claimed.
 */
export function useOwnEvents(heartbeats: Ref<Map<string, HeartbeatDoc> | null>, now: Ref<Date>, timeZone: () => string): Ref<OwnEvents | null> {
    const own = ref<OwnEvents | null>(null);
    const empty = computed(() => {
        const ids = [...(heartbeats.value?.values() ?? [])].flatMap((h) => (h.agenda?.calendars ?? []).filter((c) => c.events === 0).map((c) => c.id));
        return [...new Set(ids)].sort((a, b) => a - b).join(',');
    });
    watch(
        [empty, () => Math.floor(now.value.getTime() / REFRESH_MS)],
        async ([key], [before]) => {
            if (key !== before) own.value = null;
            if (!key) return;
            const from = startOfZonedDay(now.value, timeZone());
            const list = await fetchEventList(from, startOfZonedDay(now.value, timeZone(), UPCOMING_DAYS), timeZone()).catch(() => null);
            if (!list || key !== empty.value) return;
            const seen: OwnEvents = new Map();
            for (const event of list) {
                const id = Number(event.calendar?.domainIdentifier);
                if (event.isCanceled === true || Number.isNaN(id)) continue;
                seen.set(id, { count: (seen.get(id)?.count ?? 0) + 1, name: event.calendar?.title ?? '' });
            }
            own.value = seen;
        },
        { immediate: true },
    );
    return own;
}
