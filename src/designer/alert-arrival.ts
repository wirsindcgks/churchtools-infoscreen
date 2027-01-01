/** Where the immediate alert really stands (Plan.md 160): read off the signs of life of its screens. */
import type { HeartbeatDoc } from '../model/heartbeat';
import { t } from '../i18n/designer';
import type { AlertDoc, ScreenDoc } from '../model/schema';
import { alertShown } from '../player/alert';
import { whenWords } from './alert-time';
import { aliveState, REPORT_GRACE_MS } from './alive';

export type Arrival = 'arrived' | 'pending' | 'offline' | 'missing' | 'unknown';

/** What one screen says about the alert. `arrived` holds while offline, too: the screen keeps showing it. */
export function alertArrival(alert: AlertDoc, heartbeat: HeartbeatDoc | undefined, now: Date, timeZone: string): Arrival {
    if (!alert.updatedAt) return 'unknown';
    if (heartbeat?.alertAt === alert.updatedAt) return 'arrived';
    const { kind } = aliveState(heartbeat, now, timeZone);
    if (kind === 'never') return 'unknown';
    if (kind === 'offline') return 'offline';
    // A player from before the alert reports no `alertAt` and ends up missing: it does not show it.
    return now.getTime() - Date.parse(alert.updatedAt) < REPORT_GRACE_MS ? 'pending' : 'missing';
}

/** What a tile says about the alert on its screen; null while none runs there. `arrival` is null without the signs of life. */
export function alertLine(alert: AlertDoc | null | undefined, arrival: Arrival | null | undefined, now: Date, timeZone: string): { text: string; title: string } | null {
    if (!alertShown(alert, now, timeZone)) return null;
    if (arrival === 'pending') return { text: t.alert.tileSending, title: t.alert.tileSendingTip };
    if (arrival === 'offline' || arrival === 'missing') return { text: t.alert.tileMissed, title: t.alert.tileMissedTip };
    return { text: t.alert.tile(whenWords(alert.until, now, timeZone)), title: arrival === 'unknown' ? t.alert.tileUnknownTip : t.alert.tileTip };
}

export interface ArrivalSummary {
    arrived: number;
    /** The chosen screens that still exist. */
    total: number;
    names: Record<Arrival, string[]>;
}

/** Nothing while no alert runs or the signs of life cannot be read (`null`). */
export function arrivalSummary(
    alert: AlertDoc | null,
    screens: ScreenDoc[],
    heartbeats: Map<string, HeartbeatDoc> | null,
    now: Date,
    timeZone: string,
): ArrivalSummary | null {
    if (!heartbeats || !alertShown(alert, now, timeZone)) return null;
    const names: Record<Arrival, string[]> = { arrived: [], pending: [], offline: [], missing: [], unknown: [] };
    for (const id of alert.screenIds) {
        const screen = screens.find((s) => s.id === id);
        if (screen) names[alertArrival(alert, heartbeats.get(screen.slug), now, timeZone)].push(screen.name);
    }
    return { arrived: names.arrived.length, total: Object.values(names).flat().length, names };
}
