import { ref, watch, type Ref } from 'vue';
import { pickEvent, pollableEvents, type AgendaEvent } from '../agenda/live';
import { appointmentWindow } from '../player/data';
import { fetchCalendars } from '../ct/api';
import { churchToolsPlayerData } from '../player/data';
import { CHECK_MS, noteLimit, usePoll } from './control-pace';

/** The agendas of today are read again after this time: they take a request each, and hardly change. */
const EVENTS_MS = 10 * 60_000;

/**
 * Whether an agenda runs in ChurchTools right now (user, 2027-01-01: then no rehearsal may be chosen). The screen does not tell where it shows
 * slides or a schedule, so the page asks itself – only while `active`, and only for events around now. Running is what the live agenda says:
 * started, and its end not reached.
 */
export function useRunningAgenda(source: { active: Ref<boolean>; timeZone: Ref<string>; steering: Ref<boolean> }) {
    /** `null` – not known yet. Where it cannot be read (no right, no network) it counts as not running: nobody would get a rehearsal otherwise. */
    const running = ref<boolean | null>(null);
    let events: AgendaEvent[] = [];
    let readAt: number | null = null;

    async function read(): Promise<void> {
        if (readAt === null || Date.now() - readAt > EVENTS_MS) {
            const calendarIds = (await fetchCalendars()).map((c) => c.id);
            const { from, to } = appointmentWindow(new Date(), source.timeZone.value, 1);
            events = await churchToolsPlayerData.agendaEvents(calendarIds, from, to, source.timeZone.value, { stillAt: new Date() });
            readAt = Date.now();
        }
        const near = pollableEvents(events, Date.now());
        const positions = await Promise.all(near.map((e) => churchToolsPlayerData.agendaPosition(e.eventId)));
        running.value = near.some((e, i) => pickEvent([e], { [e.eventId]: positions[i]! }, Date.now())?.phase === 'live');
    }

    const poll = usePoll({
        read: async () => {
            if (source.active.value) await read();
        },
        delay: () => CHECK_MS,
        steering: () => source.steering.value,
        done: () => undefined,
        // What was known stays.
        failed: (error) => {
            console.warn('Ob ein Ablauf läuft, konnte nicht gelesen werden:', error);
            running.value ??= false;
        },
    });
    watch(source.active, (on) => on && void poll.now(), { immediate: true });

    /** Asks anew, right before a rehearsal is written. */
    async function check(): Promise<boolean> {
        try {
            await read();
        } catch (error) {
            noteLimit(error);
            console.warn('Ob ein Ablauf läuft, konnte nicht gelesen werden:', error);
        }
        return running.value === true;
    }

    return { running, check };
}
