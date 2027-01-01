/**
 * The sign of life of a screen (Plan.md 59): one value per screen in the category `status`, written by a
 * TV with a device login. Not a schema document – no version, and the reader skips what it does not
 * understand, since a forged or foreign value must never break the start page.
 */
export interface HeartbeatDoc {
    kind: 'heartbeat';
    /** Slug of the screen. */
    screen: string;
    /** ISO time of ChurchTools, not of the device clock. */
    at: string;
    /** Version of the player that wrote it. */
    version: string;
    /** The playlist running at that moment. */
    playlistId: string | null;
    clockConfirmed: boolean;
    /** Server time minus device time in milliseconds, only while the clock is measurably wrong; missing = right, not measured or an older player. */
    clockSkewMs?: number;
    /** The state of the playlist as the player loaded it (`playlistStand`, Plan.md 111); missing from older players. */
    contentAt?: string;
    /** `updatedAt` of the immediate alert the screen shows right now (Plan.md 160); none, or a player from before it: absent. */
    alertAt?: string;
    /** The blocks that failed while they were drawn (Plan.md 149): name of the slide and type of the block; missing = none, or an older player. */
    faults?: { slide: string; block: string }[];
    /**
     * What the screen may read of the events for its blocks "Ablauf" and "Liedblatt" (Plan.md 156); missing = no such block, not read yet,
     * or an older player. Only numbers, no names.
     */
    agenda?: AgendaReport;
}

export interface AgendaReport {
    /** The events it sees per calendar in the next eight weeks, at most `MAX_UPCOMING_EVENTS` each; empty where the list did not load. */
    calendars: { id: number; events: number }[];
    /** ChurchTools refused the list of the events, or the agenda of one (its points or its live position); missing = neither. */
    denied?: 'events' | 'agendas';
}

const count = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

function readAgendaReport(raw: unknown): AgendaReport | null {
    if (typeof raw !== 'object' || raw === null) return null;
    const { calendars, denied } = raw as Record<string, unknown>;
    if (!Array.isArray(calendars)) return null;
    const report: AgendaReport = {
        calendars: calendars.flatMap((c: unknown) => {
            const { id, events } = (c ?? {}) as Record<string, unknown>;
            return count(id) && count(events) ? [{ id, events }] : [];
        }),
    };
    if (denied === 'events' || denied === 'agendas') report.denied = denied;
    return report.calendars.length || report.denied ? report : null;
}

/** Reads one value tolerantly: `null` for anything that is not a usable sign of life; never throws. */
export function readHeartbeat(raw: unknown): HeartbeatDoc | null {
    if (typeof raw !== 'object' || raw === null) return null;
    const r = raw as Record<string, unknown>;
    if (r.kind !== 'heartbeat' || typeof r.screen !== 'string' || !r.screen) return null;
    if (typeof r.at !== 'string') return null;
    const doc: HeartbeatDoc = {
        kind: 'heartbeat',
        screen: r.screen,
        at: r.at,
        version: typeof r.version === 'string' ? r.version : '',
        playlistId: typeof r.playlistId === 'string' ? r.playlistId : null,
        clockConfirmed: r.clockConfirmed === true,
    };
    if (typeof r.clockSkewMs === 'number' && Number.isFinite(r.clockSkewMs) && !doc.clockConfirmed) doc.clockSkewMs = r.clockSkewMs;
    if (typeof r.contentAt === 'string' && r.contentAt) doc.contentAt = r.contentAt;
    if (typeof r.alertAt === 'string' && r.alertAt) doc.alertAt = r.alertAt;
    const faults = (Array.isArray(r.faults) ? r.faults : []).flatMap((f: unknown) => {
        const { slide, block } = (f ?? {}) as Record<string, unknown>;
        return typeof slide === 'string' && typeof block === 'string' ? [{ slide, block }] : [];
    });
    if (faults.length) doc.faults = faults;
    const agenda = readAgendaReport(r.agenda);
    if (agenda) doc.agenda = agenda;
    return doc;
}

/** Milliseconds of a heartbeat's time; `NaN` when it is not a date. */
export function heartbeatTime(doc: Pick<HeartbeatDoc, 'at'>): number {
    return Date.parse(doc.at);
}
