/**
 * The end of an immediate alert (Plan.md 160): it is stored as the church's wall time, like the band's `until`, and
 * computed through the time zone – never a fixed offset, also across the change of the clocks.
 */
import { zonedTimeToInstant } from '../appointments/zoned';
import { wallTime } from '../player/banner';
import { formatShortDate, formatTime } from '../player/format';

/** An alert stands a day at most. */
export const ALERT_MAX_MS = 24 * 60 * 60_000;

/** `YYYY-MM-DDTHH:mm` read as if it were UTC – for arithmetic and words on the reading itself. */
function reading(wall: string): Date {
    return new Date(`${wall}:00Z`);
}

/** The wall time `minutes` after `now`. */
export function untilAfter(now: Date, minutes: number, timeZone: string): string {
    const until = wallTime(new Date(now.getTime() + minutes * 60_000), timeZone);
    const from = wallTime(now, timeZone);
    if (until > from) return until;
    // The clocks went back in between: that reading would be over at once, so count on the reading instead.
    return new Date(reading(from).getTime() + minutes * 60_000).toISOString().slice(0, 16);
}

export type UntilProblem = 'missing' | 'past' | 'long';

/** Why an alert cannot be sent with this end; null while it can. */
export function untilProblem(until: string, now: Date, timeZone: string): UntilProblem | null {
    if (!until) return 'missing';
    if (until <= wallTime(now, timeZone)) return 'past';
    return until > wallTime(new Date(now.getTime() + ALERT_MAX_MS), timeZone) ? 'long' : null;
}

/** Whole minutes until the end, at least one while it stands. */
export function minutesLeft(until: string, now: Date, timeZone: string): number {
    const at = reading(until);
    const instant = zonedTimeToInstant(
        { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate(), hour: at.getUTCHours(), minute: at.getUTCMinutes() },
        timeZone,
    );
    return Math.max(1, Math.ceil((instant.getTime() - now.getTime()) / 60_000));
}

/** "11:30" of a wall time; on another day than today "Sa., 02.01." comes along. */
export function wallWords(wall: string, now: Date, timeZone: string): { day: string | null; time: string } {
    const at = reading(wall);
    return { day: wall.slice(0, 10) === wallTime(now, timeZone).slice(0, 10) ? null : formatShortDate(at, 'UTC'), time: formatTime(at, 'UTC') };
}

/** The same as one phrase, "11:30" or "Sa., 02.01., 11:30". */
export function whenWords(wall: string, now: Date, timeZone: string): string {
    const { day, time } = wallWords(wall, now, timeZone);
    return day ? `${day}, ${time}` : time;
}
