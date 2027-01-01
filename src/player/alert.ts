/** The immediate alert over the whole screen (schema 1.79, Plan.md 160). */
import type { AlertDoc } from '../model/schema';
import { wallTime } from './banner';

/** Shown while its `until` – the church's wall time – has not come yet. */
export function alertShown(alert: AlertDoc | null | undefined, now: Date, timeZone: string): alert is AlertDoc {
    return !!alert && wallTime(now, timeZone) < alert.until;
}
