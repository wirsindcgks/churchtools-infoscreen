/**
 * Which playlist runs now (Plan.md, Playlists und Zeitpläne). The player
 * decides this itself so that it keeps working offline.
 */
import type { Appointment } from '../appointments/normalize';
import { zonedParts } from '../appointments/zoned';
import type { OverrideDoc } from '../agenda/control';
import { endReached, serverNow, type AgendaFeed } from '../agenda/live';
import type { AppointmentEndPoint, AppointmentPoint, ScreenDoc } from '../model/schema';

export interface ScheduleContext {
    now: Date;
    timeZone: string;
    /** Until the device clock is confirmed against the server, only the default runs. */
    clockConfirmed: boolean;
    appointments: Appointment[];
    /**
     * The agendas and positions read by the player (Plan.md 118). Without it – the designer's preview – a rule "Ende des Ablaufs"
     * ends with the appointment.
     */
    agenda?: AgendaFeed;
    /** The override by the musicians (Plan.md 125 B) with the release from the settings; without it – the designer's preview – none applies. */
    override?: { doc: OverrideDoc | null | undefined; release: OverrideRelease };
}

/** The longest an override runs, whatever `until` says. */
export const OVERRIDE_MAX_MS = 4 * 60 * 60 * 1000;
/** How far after `now` the time of a choice may lie (clocks differ); further and it would defeat the limit above. */
export const OVERRIDE_CLOCK_TOLERANCE_MS = 5 * 60 * 1000;

/** What the settings release for an override (Plan.md 125 A). */
export interface OverrideRelease {
    screenIds: readonly string[];
    playlistIds: readonly string[];
}

export function activePlaylistId(screen: ScreenDoc, context: ScheduleContext): string {
    if (context.override) {
        const override = activeOverride(screen, context.override.doc, context.override.release, context);
        if (override) return override.playlistId;
    }
    const index = matchingRuleIndex(screen, context);
    return index < 0 ? screen.defaultPlaylistId : screen.schedule[index]!.playlistId;
}

/**
 * The override that applies now, or `null` (Plan.md 125 B). The settings decide what is released – the list in `steuerung` can be
 * forged by any musician. The service wins: an appointment rule whose window began after the choice ends the override for good.
 */
export function activeOverride(screen: ScreenDoc, doc: OverrideDoc | null | undefined, release: OverrideRelease, context: ScheduleContext): OverrideDoc | null {
    if (!context.clockConfirmed || !doc || doc.ended || doc.screenId !== screen.id) return null;
    if (!release.screenIds.includes(screen.id) || !release.playlistIds.includes(doc.playlistId)) return null;
    const nowMs = context.now.getTime();
    const at = Date.parse(doc.at);
    if (at > nowMs + OVERRIDE_CLOCK_TOLERANCE_MS) return null;
    if (!(nowMs < Math.min(Date.parse(doc.until), at + OVERRIDE_MAX_MS))) return null;
    for (const rule of screen.schedule) {
        if (rule.kind !== 'appointment') continue;
        const calendars = new Set(rule.calendarIds);
        const { from } = ruleWindow(rule);
        const began = context.appointments.some((a) => {
            if (!calendars.has(a.calendarId)) return false;
            const start = instant(from, a);
            return start > at && start <= nowMs;
        });
        if (began) return null;
    }
    return doc;
}

/** The rule that decides now, or -1 when the default playlist runs. */
export function matchingRuleIndex(screen: ScreenDoc, context: ScheduleContext): number {
    if (!context.clockConfirmed) return -1;
    // Earlier rules win on overlap – a fixed order, not the accident of JSON order.
    return screen.schedule.findIndex(
        (rule) =>
            (rule.kind === 'time' && matchesTimeRule(rule, context)) ||
            (rule.kind === 'appointment' && matchesAppointmentRule(rule, context)),
    );
}

type TimeRule = Extract<ScreenDoc['schedule'][number], { kind: 'time' }>;
type AppointmentRule = Extract<ScreenDoc['schedule'][number], { kind: 'appointment' }>;

function matchesTimeRule(rule: TimeRule, { now, timeZone }: ScheduleContext): boolean {
    const p = zonedParts(now, timeZone);
    const minute = p.hour * 60 + p.minute;
    const { from, to } = timeRuleMinutes(rule);
    if (rule.weekdays.includes(p.weekday) && minute >= from && minute < to) return true;
    // The night after: a rule of Saturday until 02:00 still runs on Sunday at 01:00.
    const yesterday = p.weekday === 1 ? 7 : p.weekday - 1;
    return rule.weekdays.includes(yesterday) && minute + DAY_MINUTES < to;
}

const DAY_MINUTES = 24 * 60;

/**
 * The window of a time rule in minutes after the midnight its weekday begins with; `to` lies behind 24:00 where the rule runs into the
 * next day. "Until 23:59" means midnight: before schema 1.73 there was no other way to say it, and the default showed for a minute.
 */
export function timeRuleMinutes(rule: { from: string; to: string }): { from: number; to: number } {
    const from = toMinutes(rule.from);
    const to = toMinutes(rule.to);
    if (to === DAY_MINUTES - 1) return { from, to: DAY_MINUTES };
    return { from, to: to < from || to === 0 ? to + DAY_MINUTES : to };
}

/**
 * Where an appointment rule's window begins and ends. Rules from before
 * schema 1.5 run from `minutesBefore` the start to `minutesAfter` the end.
 */
export function ruleWindow(rule: AppointmentRule): { from: AppointmentPoint; to: AppointmentEndPoint } {
    return {
        from: rule.from ?? { anchor: 'start', minutes: -rule.minutesBefore },
        to: rule.to ?? { anchor: 'end', minutes: rule.minutesAfter },
    };
}

function instant(point: AppointmentEndPoint, appointment: { start: Date; end: Date }): number {
    return (point.anchor === 'start' ? appointment.start : appointment.end).getTime() + point.minutes * 60_000;
}

/** Whether the end of a rule's window has not come yet for this appointment. */
function beforeEnd(to: AppointmentEndPoint, appointment: Appointment, { now, agenda }: ScheduleContext): boolean {
    const nowMs = now.getTime();
    if (to.anchor !== 'agendaEnd') return nowMs < instant(to, appointment);
    const bufferMs = Math.max(0, to.minutes) * 60_000;
    if (!agenda) return nowMs < appointment.end.getTime();
    const event = agenda.events.find((e) => e.calendarId === appointment.calendarId && e.startMs === appointment.start.getTime());
    if (!event) return nowMs < appointment.end.getTime() + bufferMs;
    const position = agenda.positions[event.eventId] ?? undefined;
    return !endReached(event, position, serverNow(nowMs, position), bufferMs);
}

function matchesAppointmentRule(rule: AppointmentRule, context: ScheduleContext): boolean {
    const calendars = new Set(rule.calendarIds);
    const { from, to } = ruleWindow(rule);
    return context.appointments.some(
        (a) => calendars.has(a.calendarId) && context.now.getTime() >= instant(from, a) && beforeEnd(to, a, context),
    );
}

function toMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number) as [number, number];
    return h * 60 + m;
}

/** The agenda-ended rules of a screen: the appointment rules whose end is the end of the live agenda. */
function agendaRules(screen: ScreenDoc) {
    return screen.schedule.flatMap((rule) => (rule.kind === 'appointment' && rule.to?.anchor === 'agendaEnd' ? [{ rule, to: rule.to }] : []));
}

/** The calendars of the rules that end with the live agenda, each once and sorted (Plan.md 118). */
export function agendaRuleCalendars(screen: ScreenDoc): number[] {
    return [...new Set(agendaRules(screen).flatMap(({ rule }) => rule.calendarIds))].sort((a, b) => a - b);
}

/** The largest buffer (ms) of those rules; 0 without any. */
export function agendaRuleBufferMs(screen: ScreenDoc): number {
    return Math.max(0, ...agendaRules(screen).map(({ to }) => Math.max(0, to.minutes) * 60_000));
}
