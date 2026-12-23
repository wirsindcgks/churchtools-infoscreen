import { onBeforeUnmount, ref } from 'vue';
import { retryAfterMs } from '../ct/client';

/**
 * How often the phone page reads (Plan.md 148). ChurchTools allows 600 requests a minute and address (G16), and all phones in the house
 * share them with the stage monitor. So a phone that steers goes first: it reads faster and is back first after a `429`; one that only
 * reads along waits. A tap is always written at once.
 */

/** A phone steers for this long after its last tap; after that it counts as reading along. */
export const STEERING_MS = 10 * 60_000;
/** Reading agenda and choice from ChurchTools itself, where the screen does not report them. */
export const DIRECT_STEERING_MS = 2500;
export const DIRECT_READING_MS = 4000;
/** Where the screen reports them, a look from time to time whether it still does. */
export const CHECK_MS = 30_000;
/** What the ones who read along wait longer after a `429`. */
export const STAND_BACK_MS = 30_000;
/** The phones do not all come back in the same second. */
const SPREAD_MS = 10_000;

/** Until when the readings hold back after a `429`; 0 = no limit. For the whole tab: leaving the page and coming back does not end it. */
export const limitedUntil = ref(0);

export function isSteering(lastTapMs: number | null, reading: boolean, nowMs: number): boolean {
    return !reading && lastTapMs !== null && nowMs - lastTapMs <= STEERING_MS;
}

/** The pause between two readings of agenda or choice. `reported` – the screen reports them and is not behind. */
export function directDelay(reported: boolean, steering: boolean): number {
    if (reported) return CHECK_MS;
    return steering ? DIRECT_STEERING_MS : DIRECT_READING_MS;
}

/** Remembers a `429`, for all readings of the page; `true` where it was one. */
export function noteLimit(error: unknown, nowMs = Date.now()): boolean {
    const wait = retryAfterMs(error, nowMs);
    if (wait === undefined) return false;
    limitedUntil.value = Math.max(limitedUntil.value, nowMs + wait + Math.random() * SPREAD_MS);
    return true;
}

/** How long the page still has to hold back; 0 = not at all. */
export function limitLeft(steering: boolean, nowMs = Date.now()): number {
    if (!limitedUntil.value) return 0;
    return Math.max(0, limitedUntil.value + (steering ? 0 : STAND_BACK_MS) - nowMs);
}

/**
 * Reads again and again while the page is seen, `delay` after the last reading; holds back after a `429`. `now` reads at once,
 * `schedule` only sets the time anew (after a tap, or when `delay` changed). Ends with the component.
 */
export function usePoll(options: { read: () => Promise<void>; delay: () => number; steering: () => boolean; done: () => void; /** Not for a `429`: the page says that in one place, by {@link limitLeft}. */ failed: (error: unknown) => void }): { now: () => Promise<void>; schedule: () => void } {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const seen = () => document.visibilityState === 'visible';

    function schedule(): void {
        clearTimeout(timer);
        if (gone || !seen()) return;
        timer = setTimeout(() => void now(), Math.max(options.delay(), limitLeft(options.steering())));
    }

    async function now(): Promise<void> {
        clearTimeout(timer);
        if (gone || !seen()) return;
        if (limitLeft(options.steering()) === 0) {
            try {
                await options.read();
                if (!gone) options.done();
            } catch (error) {
                if (!noteLimit(error) && !gone) options.failed(error);
            }
        }
        schedule();
    }

    const onVisibility = () => (seen() ? void now() : clearTimeout(timer));
    document.addEventListener('visibilitychange', onVisibility);
    onBeforeUnmount(() => {
        gone = true;
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', onVisibility);
    });
    return { now, schedule };
}
