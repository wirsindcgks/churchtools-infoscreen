/**
 * Consideration for the API and for a device nobody watches (Plan.md, Player):
 * random offset on every interval so screens do not ask in the same second
 * after a power cut, exponential backoff on errors, and a time limit on every
 * request – the test instance once took 25 seconds for `whoami`.
 */

import { tp } from '../i18n/player';

export const INTERVALS = {
    /** Until the next question for the time of ChurchTools, after the device's clock was set and no answer came. */
    clockRetryMs: 30_000,
    /** Screen configuration: short, so a designer sees the change before leaving. */
    configMs: 2 * 60_000,
    /**
     * The quick check of what designers saved (Plan.md, 26): one small request,
     * so a saved change is on the TV within about 20 seconds.
     */
    quickCheckMs: 20_000,
    /** ChurchTools data. */
    dataMs: 10 * 60_000,
    /**
     * The position of the live agenda while a service is on (Plan.md 118): as often as ChurchTools' own live view (G81) – 5 s felt slow
     * on the stage (user, 2026-11-11). About 24 requests a minute per device, only from half an hour before to an hour after the
     * service; the limit is 600 a minute per IP address (G16).
     */
    agendaMs: 2_500,
    /** The choice of the musicians (Plan.md 121 E): once a second, only while a `songsheet` is shown and an event is near (G16: 600 a minute per IP address). */
    controlMs: 1_000,
    /** How long the position of the screen waits for more changes before it is written (Plan.md 124 C). */
    positionDebounceMs: 300,
    /** After a failed write of the position (not a `403`): try again this soon (Plan.md 124 C). */
    positionRetryMs: 10_000,
    /** The sign of life of a TV with a device login (Plan.md 59); the designer calls a screen online for 15 minutes after it. */
    aliveMs: 5 * 60_000,
    /** Pause after a `403` on the sign of life: the right is not granted yet, so asking every five minutes helps nobody. */
    aliveForbiddenMs: 30 * 60_000,
    requestTimeoutMs: 20_000,
    maxBackoffMs: 30 * 60_000,
    /** Failing this long without a break, the player starts afresh – if the page itself can load. */
    reloadAfterFailingMs: 30 * 60_000,
    /** Least time between two reloads for newer data, so a stale copy of the page cannot loop (docs/Ausfall.md). */
    newerDataReloadPauseMs: 10 * 60_000,
    /** The nightly reload waits this long when the page would not load (docs/Ausfall.md). */
    nightlyRetryMs: 60 * 60_000,
    /** How often the player asks whether a newer version is installed (Plan.md 117): the TV shows it within a quarter of an hour. */
    updateCheckMs: 15 * 60_000,
    /** A newer version waits this long between two looks whether a service or a rehearsal is over (Plan.md 117). */
    updateRetryMs: 60_000,
} as const;

/** Spreads an interval by ±`spread` so that many devices drift apart. */
export function withJitter(ms: number, random = Math.random, spread = 0.2): number {
    return Math.round(ms * (1 - spread + 2 * spread * random()));
}

/** Delay after `failures` consecutive errors; honours `Retry-After` when given. */
export function backoffDelay(baseMs: number, failures: number, retryAfterMs?: number): number {
    const exponential = Math.min(baseMs * 2 ** Math.max(failures - 1, 0), INTERVALS.maxBackoffMs);
    return Math.max(exponential, retryAfterMs ?? 0);
}

export class TimeoutError extends Error {
    constructor(ms: number) {
        super(tp.noAnswer(Math.round(ms / 1000)));
        this.name = 'TimeoutError';
    }
}

export function withTimeout<T>(promise: Promise<T>, ms: number = INTERVALS.requestTimeoutMs): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    return Promise.race([
        promise,
        new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
        }),
    ]).finally(() => clearTimeout(timer));
}

/** Milliseconds until the next local 03:xx, for the nightly reload. */
export function msUntilNightlyReload(now: Date, random = Math.random): number {
    const next = new Date(now);
    next.setHours(3, Math.floor(random() * 60), 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next.getTime() - now.getTime();
}

/** How far the player looks for the next event of the block "Ablauf"; its text says eight weeks. */
export const UPCOMING_DAYS = 56;
