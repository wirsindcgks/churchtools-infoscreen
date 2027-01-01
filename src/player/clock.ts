/**
 * A Raspberry Pi has no battery-backed clock: after a power cut it starts with
 * the time of its last shutdown until NTP catches up. The player therefore
 * compares the device time with the `Date` header of a server response and
 * treats the clock as unconfirmed while they disagree (Plan.md, Player).
 */
export const MAX_CLOCK_SKEW_MS = 2 * 60_000;

export interface ClockState {
    confirmed: boolean;
    /** Server time minus device time, in milliseconds. */
    skewMs: number | null;
}

export function checkClock(serverDateHeader: string | null | undefined, deviceNow: Date): ClockState {
    const server = serverDateHeader ? Date.parse(serverDateHeader) : Number.NaN;
    if (Number.isNaN(server)) return { confirmed: false, skewMs: null };
    const skewMs = server - deviceNow.getTime();
    return { confirmed: Math.abs(skewMs) <= MAX_CLOCK_SKEW_MS, skewMs };
}

/** The time of ChurchTools by the last check: what an end or a beginning set in the designer is measured by, also where the device's clock is wrong (Plan.md 161). */
export function serverTime(deviceNow: Date, skewMs: number): Date {
    return new Date(deviceNow.getTime() + skewMs);
}

const JUMP_MS = 10_000;

/**
 * Whether the device's clock was set since the last call: it then moved otherwise than the time since the start of the page. A Raspberry Pi
 * does that once NTP answers, and the deviation measured before no longer holds. A device that slept looks the same – measuring again is right there, too.
 */
export function createJumpWatch(wallMs: () => number = () => Date.now(), runMs: () => number = () => performance.now()): () => boolean {
    let last = wallMs() - runMs();
    return () => {
        const now = wallMs() - runMs();
        const jumped = Math.abs(now - last) > JUMP_MS;
        last = now;
        return jumped;
    };
}
