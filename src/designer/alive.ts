import type { HeartbeatDoc } from '../model/heartbeat';
import type { ScreenRef } from '../store/screen-repository';
import { lastEdited } from './last-edited';
import { t } from '../i18n/designer';
import { LOCALE } from '../i18n/player';

/**
 * A screen counts as online while its last sign of life is at most this old: twice the longest jittered
 * beat of 6 minutes, plus a reserve – one missed beat colours nothing red (Plan.md 59).
 */
export const ALIVE_WINDOW_MS = 15 * 60_000;

/** What the last sign of life says beyond "online" (Plan.md 111): the software of the player, or the state of the presentation it shows. */
export interface AliveDetail {
    text: string;
    /** Tooltip; empty when there is nothing to add. */
    title: string;
    /** Differs from what is expected – coloured as a hint. */
    notice: boolean;
}

export interface AliveState {
    kind: 'online' | 'offline' | 'never';
    text: string;
    title: string;
    /** Only while the screen has reported at all; both are the state of its last sign of life. Software only when it is not the installed one. */
    software?: AliveDetail;
    /** Only while the clock of the device is wrong (Plan.md 149, C3): then no schedule applies and the clock block stays empty. */
    clock?: AliveDetail;
    /** Only while blocks fail on the screen (Plan.md 149, C6). */
    faults?: AliveDetail;
    /** Only while the screen lacks the rights for the events of "Ablauf" and "Liedblatt" (Plan.md 156). */
    rights?: AliveDetail;
    content?: AliveDetail;
}

/**
 * The sign of life is taken for the player's report if it is this much younger than the publication: the quick
 * check takes over a change in about 20 seconds (`INTERVALS.quickCheckMs`); with the pause until the next beat
 * the player could not have said anything yet.
 */
export const REPORT_GRACE_MS = 2 * 60_000;

/** The deviation from the installed version (the designer's), or nothing while there is none (Plan.md 111). */
function softwareDetail(version: string, installed: string, notice: string): AliveDetail | undefined {
    if (!version) return { text: t.common.alive.playerUnknown, title: notice, notice: false };
    if (version === installed) return undefined;
    return { text: t.common.alive.playerDiffers(version, installed), title: notice, notice: true };
}

/** How far the clock of the device is off, or nothing while it is right or was not measured. */
function clockDetail(heartbeat: HeartbeatDoc, notice: string): AliveDetail | undefined {
    const skew = heartbeat.clockSkewMs;
    if (heartbeat.clockConfirmed || !skew) return undefined;
    const minutes = Math.round(Math.abs(skew) / 60_000);
    const by =
        minutes < 120 ? t.common.alive.minutes(minutes) : minutes < 48 * 60 ? t.common.alive.hours(Math.round(minutes / 60)) : t.common.alive.days(Math.round(minutes / (24 * 60)));
    const title = notice ? `${t.common.alive.clockTitle} ${notice}` : t.common.alive.clockTitle;
    return { text: skew > 0 ? t.common.alive.clockSlow(by) : t.common.alive.clockFast(by), title, notice: true };
}

/** The events this person sees per calendar id, with the name of the calendar; a calendar without events is missing. */
export type OwnEvents = Map<number, { count: number; name: string }>;

/**
 * What the screen may not read of the events (Plan.md 156), or nothing (user, 2026-12-30: only missing rights are worth a line). No events
 * alone is no fault: only where this person sees some in the same calendar the screen lacks the right. That compares with now, so only
 * for a screen that is online.
 */
function rightsDetail(heartbeat: HeartbeatDoc, own: OwnEvents | null, notice: string): AliveDetail | undefined {
    const report = heartbeat.agenda;
    if (!report) return undefined;
    const words = t.common.alive;
    const detail = (text: string, title: string): AliveDetail => ({ text, title: notice ? `${title} ${notice}` : title, notice: true });
    if (report.denied === 'events') return detail(words.eventsDenied, words.eventsRightsTitle);
    const blind = notice ? [] : report.calendars.filter((c) => c.events === 0 && own?.has(c.id)).map((c) => own!.get(c.id)!.name || String(c.id));
    if (blind.length) return detail(words.eventsBlind(blind), `${words.eventsBlindTitle} ${words.eventsRightsTitle}`);
    return report.denied === 'agendas' ? detail(words.agendasDenied, words.eventsRightsTitle) : undefined;
}

/** Which blocks failed on the screen, or nothing while all draw. */
function faultsDetail(heartbeat: HeartbeatDoc, notice: string): AliveDetail | undefined {
    const faults = heartbeat.faults ?? [];
    if (!faults.length) return undefined;
    const names: Record<string, unknown> = t.blocks;
    const nameOf = (type: string) => (Object.hasOwn(names, type) ? String(names[type]) : type);
    const where = faults.map((f) => t.common.alive.faultWhere(nameOf(f.block), f.slide)).join(', ');
    const title = `${where}. ${t.common.alive.faultTitle}${notice ? ` ${notice}` : ''}`;
    return { text: faults.length === 1 ? t.common.alive.fault(nameOf(faults[0]!.block)) : t.common.alive.faultsIn(faults.length), title, notice: true };
}

/**
 * "Stand …": the state of the presentation the player loaded. "veraltet" when the playlist has a newer published state that the
 * player had time to take over – see `REPORT_GRACE_MS`.
 */
function contentDetail(heartbeat: HeartbeatDoc, publishedAt: string | null, timeZone: string, offline: string): AliveDetail {
    const title = offline ? `${t.common.alive.standTitle}. ${offline}` : t.common.alive.standTitle;
    const when = heartbeat.contentAt ? lastEdited(heartbeat.contentAt, null, timeZone)?.when : null;
    if (!heartbeat.contentAt || !when) return { text: t.common.alive.standUnknown, title, notice: false };
    const published = publishedAt ? Date.parse(publishedAt) : Number.NaN;
    const stale =
        published > Date.parse(heartbeat.contentAt) && published < Date.parse(heartbeat.at) - REPORT_GRACE_MS;
    return { text: stale ? t.common.alive.standStale(when) : t.common.alive.standOf(when), title, notice: stale };
}

/**
 * What a tile says about the life of a screen. Compared with the clock of this browser; a sign of life
 * in the future (a device clock that runs ahead) counts as online. Unreadable counts as never.
 */
export function aliveState(
    heartbeat: HeartbeatDoc | undefined,
    now: Date,
    timeZone: string,
    /** The published state of the playlist the screen reported (`ScreenPlaylist.editedAt`), if known. */
    publishedAt: string | null = null,
    installed: string = __APP_VERSION__,
    /** What this person sees, for a screen that sees no events; `null` = not known. */
    own: OwnEvents | null = null,
): AliveState {
    const at = heartbeat ? Date.parse(heartbeat.at) : Number.NaN;
    if (!heartbeat || Number.isNaN(at)) return { kind: 'never', text: t.common.alive.neverText, title: t.common.alive.neverTitle };
    const when = lastEdited(heartbeat.at, null, timeZone, t.common.edited.lastSign);
    const title = `${when?.whenTitle ?? ''}${heartbeat.version ? t.common.alive.playerVersion(heartbeat.version) : ''}`;
    const online = now.getTime() - at <= ALIVE_WINDOW_MS;
    // Offline, the lines are the state of the last sign of life, not of now (Plan.md 111).
    const notice = online ? '' : t.common.alive.lastReported;
    const details = {
        software: softwareDetail(heartbeat.version, installed, notice),
        clock: clockDetail(heartbeat, notice),
        faults: faultsDetail(heartbeat, notice),
        rights: rightsDetail(heartbeat, own, notice),
        content: contentDetail(heartbeat, publishedAt, timeZone, notice),
    };
    if (online) return { kind: 'online', text: t.common.alive.online, title, ...details };
    return { kind: 'offline', text: t.common.alive.offlineSince(when?.when ?? ''), title, ...details };
}

/** A screen whose sign of life says it shows a playlist right now, with the time of that sign. */
export interface LiveScreen {
    screen: ScreenRef;
    /** ISO time of the sign of life. */
    at: string;
}

/**
 * The screens of `screens` on which the playlist runs right now (Plan.md 77): online by `aliveState` and
 * reporting this playlist's id. Unreadable signs of life (`null`) give none – no hint either way.
 */
export function liveScreens(
    /** The playlist – or, for a main part (Plan.md 120), it and the presentations embedding it. */
    playlistId: string | readonly string[],
    screens: ScreenRef[],
    heartbeats: Map<string, HeartbeatDoc> | null,
    now: Date,
): LiveScreen[] {
    if (!heartbeats) return [];
    const live: LiveScreen[] = [];
    for (const screen of screens) {
        const heartbeat = heartbeats.get(screen.slug);
        const ids: readonly string[] = typeof playlistId === 'string' ? [playlistId] : playlistId;
        if (!heartbeat?.playlistId || !ids.includes(heartbeat.playlistId)) continue;
        // The kind does not depend on the time zone.
        if (aliveState(heartbeat, now, 'UTC').kind === 'online') live.push({ screen, at: heartbeat.at });
    }
    return live;
}

const quoted = (live: LiveScreen[]) => live.map((l) => `„${l.screen.name}“`).join(', ');

/** "Läuft gerade auf „Foyer links“ – laut Lebenszeichen von 14:32"; with several screens, the youngest sign. */
export function liveTitle(live: LiveScreen[], timeZone: string): string {
    const youngest = Math.max(...live.map((l) => Date.parse(l.at)));
    const time = new Intl.DateTimeFormat(LOCALE, { timeZone, hour: '2-digit', minute: '2-digit' }).format(youngest);
    return t.common.runningOn(quoted(live), time);
}

/** The tooltip of "Veröffentlichen" while the playlist runs: where the change will show up, and when. */
export function liveSaveTitle(live: LiveScreen[]): string {
    return t.editor.saveOnLive(quoted(live));
}
