/**
 * Everything the player fetches, behind one interface so that it can be
 * replaced in tests. Every request has a time limit.
 */
import { churchtoolsClient } from '@churchtools/churchtools-client';
import type { ClickDoc, ControlDoc, OverrideDoc, RehearsalDoc } from '../agenda/control';
import { liveItems, parsePosition, type AgendaEvent, type UpcomingEvent, type LiveItem, type LivePosition } from '../agenda/live';
import { pdfFiles, readPdfSheet } from '../agenda/pdf-sheet';
import { arrangementSheet, isRehearsalSheet, pickSheetFile, readSongSheet, type SheetKind, type SongSheet } from '../agenda/songsheet';
import { pdfReader } from '../pdf/load';
import { normalizeAppointments, type Appointment } from '../appointments/normalize';
import { needsAppointmentRooms } from '../appointments/rooms';
import { needsAppointmentTags } from '../appointments/tags';
import { allowedServiceIds, appointmentServicesInUse } from '../appointments/services';
import { startOfZonedDay } from '../appointments/zoned';
import {
    fetchAgenda,
    fetchAgendaSongs,
    fetchSheetFile,
    fetchSheetText,
    fetchSong,
    fetchAppointments,
    fetchPublicCalendars,
    fetchBookings,
    fetchChurchLogoUrl,
    fetchEventList,
    fetchEvents,
    fetchGroupHomepage,
    fetchGroupHomepageList,
    fetchGroupMembers,
    fetchLivePosition,
    LiveAgendaDeniedError,
    fetchPersonFields,
    fetchPersons,
    fetchPosts,
    fetchResourceMasterdata,
    fetchServiceGroups,
    fetchServices,
    fetchTimeZone,
    type SongArrangementResponse,
} from '../ct/api';
import { currentPerson, ensureSignedIn, httpStatus, instanceBaseUrl, type TokenLogin } from '../ct/client';
import { deniedPeople, nameFormatKeys, normalizeMembers, personFieldFormats, personFieldValues, unreleasedPeople, withPersonFields, type PeopleGroup } from '../groups/members';
import { normalizeHomepage, type HomepageGroups } from '../groups/normalize';
import type { HeartbeatDoc } from '../model/heartbeat';
import type { PositionDoc } from '../model/position';
import type { ScreenDoc, SlideDoc } from '../model/schema';
import { normalizePosts, type Post } from '../posts/normalize';
import { normalizeBookings, roomsOf, type RoomBookings } from '../rooms/normalize';
import { getRepository } from '../store/backend';
import type { ContentRevisions, LoadedScreen } from '../store/screen-repository';
import { withTimeout } from './timing';

export interface PlayerData {
    /** Fails unless a real person – with a device account, exactly that one – is signed in (G20). */
    assertSignedIn(): Promise<void>;
    loadScreen(slug: string): Promise<LoadedScreen>;
    /** The revisions of schedule and playlists – cheap, to decide whether `loadScreen` is needed. */
    contentRevisions(screenId: string): Promise<ContentRevisions>;
    timeZone(): Promise<string>;
    churchName(): Promise<string>;
    /** Image service address of the church logo, without size (G29). */
    churchLogo(): Promise<string | null>;
    /** `Date` header of a server response, for the clock check. */
    serverDate(): Promise<string | null>;
    /**
     * With `rooms`, the booked rooms come along (schema 1.16, Plan.md 50). Names
     * the stammdaten cannot give – no right, a failure – leave the appointments
     * without rooms; they never fail the appointments. The same goes for `services`
     * (schema 1.17, Plan.md 51): any failure – a 403 too – leaves out the services only.
     * `roomTypeIds`: the resource types that count as rooms (schema 1.35); missing = the type "Raum".
     * `tags`: the tags of the appointments come along (schema 1.37, Plan.md 82 C); without them `tagIds` stays empty.
     * `releasedCalendarIds`: non-public calendars an administrator released for screens (schema 1.40, Plan.md 85 b).
     */
    appointments(
        calendarIds: number[],
        from: Date,
        to: Date,
        timeZone: string,
        options?: { rooms?: boolean; services?: number[]; roomTypeIds?: number[]; tags?: boolean; releasedCalendarIds?: number[] },
    ): Promise<Appointment[]>;
    posts(groupIds: number[], limit: number): Promise<Post[]>;
    /**
     * The groups of the homepages at these parent groups (schema 1.14). A
     * homepage that is gone or disabled comes back without groups – its
     * groups leave the TV (Plan.md 43, g).
     */
    groupHomepages(parentGroupIds: number[]): Promise<HomepageGroups[]>;
    /**
     * The members of the people group with their member fields (schema 1.51, Plan.md 112). The device accounts of the
     * setup (`settings.peopleDeviceIds`) are left out, and with `excludeSelf` the account that asks – the device on
     * the TV; the designer's preview keeps it, there it is a person. A `403` comes back as a group marked `denied`, other errors fail.
     * `personFieldKeys` (schema 1.54): the released person fields a block chose – only then `/persons` is read, once for the people
     * of the group; only these keys are kept. Without the right the fields stay empty.
     */
    people(groupId: number, deviceIds?: readonly number[], excludeSelf?: boolean, personFieldKeys?: readonly string[]): Promise<PeopleGroup>;
    /**
     * The events of the calendars within `[from, to)` that have an agenda, with the agenda as the live view lists it (schema 1.61,
     * Plan.md 118). An event without an agenda (`404`) or one the account may not read (`403`) is left out; other errors fail.
     * With `sheets` (a `songsheet` block is shown) the text files of the songs are read and hang at their points (Plan.md 121 B);
     * where the account may not read them (right 313, G82) the points stay without.
     * With `stillAt`, an event begun the day before `from` comes too if its end lies after that time – a service across midnight.
     */
    agendaEvents(calendarIds: number[], from: Date, to: Date, timeZone: string, options?: { sheets?: boolean; stillAt?: Date; onDenied?: () => void }): Promise<AgendaEvent[]>;
    /**
     * The events of the calendars that begin before `to` and are not over by `from`, by start, without the cancelled ones (Plan.md 123,
     * 154) – whether they have an agenda yet does not matter. At most `MAX_UPCOMING_EVENTS` per calendar: the block picks the next one
     * itself, as time goes on. The name comes along only where the public may see it: a public or released calendar (`releasedCalendarIds`,
     * as for the appointments) and an appointment that is not internal – the device reads those too (G49).
     */
    upcomingEvents(calendarIds: number[], from: Date, to: Date, timeZone: string, releasedCalendarIds?: readonly number[]): Promise<UpcomingEvent[]>;
    /** The live position of an event; `null` without the right (`403`, or `status: "fail"`) – the block then stays empty. Other errors fail. */
    agendaPosition(eventId: number): Promise<LivePosition | null>;
    /** The latest choice of the musicians per event (Plan.md 121 E); `{}` where the category is missing or not readable (`403`). Other errors fail. */
    controls(): Promise<Record<number, ControlDoc>>;
    /** The latest rehearsal choice of the musicians (Plan.md 121, "Proben"); `null` where there is none or it is not readable (`403`). Other errors fail. */
    rehearsal(): Promise<RehearsalDoc | null>;
    /** The latest override of a screen by the musicians (Plan.md 125 B); `null` where there is none or it is not readable (`403`). Other errors fail. */
    override(screenId: string): Promise<OverrideDoc | null>;
    /** The click value of a screen (Plan.md 124 C); `null` where there is none or it is not readable (`403`). Other errors fail. */
    click(screenId: string): Promise<ClickDoc | null>;
    /**
     * The song of a rehearsal choice as a point the block "Liedblatt" draws: its arrangement with the raw file (`sheetOf` transposes and
     * applies the flow, as the phone page does, so the parts are the same on both). `null` where the song is gone or not readable (`403`/`404`);
     * without a file the point has no `sheet`. Remembered per song and arrangement. Other errors fail.
     */
    rehearsalItem(doc: RehearsalDoc): Promise<LiveItem | null>;
    /**
     * The confirmed bookings of these rooms within `[from, to)` (schema 1.16).
     * A room the caller may not read (403), that the stammdaten do not name or
     * that is no room – of no type in `roomTypeIds` (schema 1.35) – drops out; other errors fail.
     */
    rooms(resourceIds: number[], from: Date, to: Date, timeZone: string, roomTypeIds?: number[]): Promise<RoomBookings[]>;
    /**
     * Writes the sign of life of this screen (Plan.md 59). Only a TV with a device login does; for anyone else
     * this does nothing. Fails without the right to write it – the caller must not let that touch the display.
     */
    reportAlive(doc: HeartbeatDoc): Promise<void>;
    /** Writes where this screen stands (Plan.md 124 C); like {@link reportAlive} only with a device login, and failing without the right. */
    reportPosition(doc: PositionDoc): Promise<void>;
}

/** Data from ChurchTools; with `login`, only for that device account. */
export function createChurchToolsPlayerData(login?: TokenLogin): PlayerData {
    return {
        ...churchToolsPlayerData,
        async assertSignedIn() {
            await withTimeout(ensureSignedIn(login));
        },
        // A person who opens the player in their own browser is not a TV: only the device login reports.
        async reportAlive(doc) {
            if (!login) return;
            const { repository } = await withTimeout(getRepository());
            await withTimeout(repository.writeHeartbeat(doc));
        },
        async reportPosition(doc) {
            if (!login) return;
            const { repository } = await withTimeout(getRepository());
            await withTimeout(repository.writePosition(doc));
        },
    };
}

export const churchToolsPlayerData: PlayerData = {
    reportAlive: () => Promise.resolve(),
    reportPosition: () => Promise.resolve(),
    async assertSignedIn() {
        await withTimeout(ensureSignedIn());
    },
    async loadScreen(slug) {
        const { repository } = await withTimeout(getRepository());
        return withTimeout(repository.loadScreen(slug));
    },
    async contentRevisions(screenId) {
        const { repository } = await withTimeout(getRepository());
        return withTimeout(repository.contentRevisions(screenId));
    },
    timeZone: () => withTimeout(fetchTimeZone()),
    async churchName() {
        const info = await withTimeout(churchtoolsClient.get<{ siteName?: string }>('/info'));
        return info.siteName ?? '';
    },
    churchLogo: () => withTimeout(fetchChurchLogoUrl(instanceBaseUrl())),
    async serverDate() {
        const response = await withTimeout(
            churchtoolsClient.get<{ headers?: Record<string, string> }>('/info', {}, true),
        );
        return response.headers?.date ?? null;
    },
    async appointments(calendarIds, from, to, timeZone, options = {}) {
        const wantsRooms = options.rooms === true;
        const serviceIds = options.services ?? [];
        // Only what the public user sees plus what an administrator released, even where the account may read more
        // (Plan.md 73, 85 b, G53). A failure here fails the fetch.
        const showable = new Set((await withTimeout(fetchPublicCalendars(instanceBaseUrl()))).map((c) => c.id));
        for (const id of options.releasedCalendarIds ?? []) showable.add(id);
        const wanted = calendarIds.filter((id) => showable.has(id));
        if (!wanted.length) return [];
        const [raw, rooms, serviceInput] = await Promise.all([
            readableAppointments(wanted, (ids) =>
                withTimeout(fetchAppointments(ids, from, to, timeZone, { bookings: wantsRooms, tags: options.tags === true })),
            ),
            wantsRooms
                ? withTimeout(fetchResourceMasterdata()).then((masterdata) => roomsOf(masterdata, options.roomTypeIds), (error: unknown) => {
                      console.warn('Räume der Termine konnten nicht geladen werden:', error);
                      return [];
                  })
                : [],
            serviceIds.length
                ? Promise.all([
                      withTimeout(fetchEvents(from, to, timeZone)),
                      withTimeout(fetchServices()),
                      withTimeout(fetchServiceGroups()),
                  ]).then(
                      ([events, services, serviceGroups]) => ({ events, services, serviceGroups, chosen: serviceIds }),
                      (error: unknown) => {
                          console.warn('Dienste der Termine konnten nicht geladen werden:', error);
                          return undefined;
                      },
                  )
                : undefined,
        ]);
        return normalizeAppointments(raw, timeZone, rooms, serviceInput);
    },
    async posts(groupIds, limit) {
        const raw = await withTimeout(fetchPosts(groupIds, limit));
        return normalizePosts(raw);
    },
    async groupHomepages(parentGroupIds) {
        if (!parentGroupIds.length) return [];
        const baseUrl = instanceBaseUrl();
        const list = await withTimeout(fetchGroupHomepageList(baseUrl));
        return Promise.all(
            parentGroupIds.map(async (parentGroupId) => {
                const entry = list.find((e) => e.parentGroupId === parentGroupId);
                if (!entry) return { parentGroupId, groups: [] };
                const raw = await withTimeout(fetchGroupHomepage(baseUrl, entry.hash));
                return { parentGroupId, groups: normalizeHomepage(raw, baseUrl) };
            }),
        );
    },
    async people(groupId, deviceIds = [], excludeSelf = true, personFieldKeys = []) {
        try {
            const raw = await withTimeout(fetchGroupMembers(groupId));
            // On the TV the one who asks is the device – a device the list does not know yet is no card either (Plan.md 112).
            const own = excludeSelf ? await currentPerson().then((person) => person.id, () => undefined) : undefined;
            const group = normalizeMembers(groupId, raw.members, raw.roles, own === undefined ? deviceIds : [own, ...deviceIds], personFieldKeys.length > 0, raw.fieldDefs);
            if (!personFieldKeys.length) return group;
            // Person fields (schema 1.54): one read for the people of the cards, and only the released and chosen keys are kept.
            // Without "Personendaten sehen" the answer is a `403` or has nothing in it – the fields stay empty then, no error.
            const ids = group.people.flatMap((p) => (p.personId == null ? [] : [p.personId]));
            // The definitions (`GET /fields`) give the types; the device may read them (G76). Without them text and birthday only.
            const [persons, defs] = await Promise.all([
                withTimeout(fetchPersons(ids)).catch((error: unknown) => {
                    if (httpStatus(error) !== 403) throw error;
                    return [];
                }),
                withTimeout(fetchPersonFields()).catch(() => []),
            ]);
            return withPersonFields(group, personFieldValues(persons, personFieldKeys, defs), personFieldKeys, personFieldFormats(personFieldKeys, defs));
        } catch (error) {
            if (httpStatus(error) !== 403) throw error;
            return deniedPeople(groupId);
        }
    },
    async agendaEvents(calendarIds, from, to, timeZone, options) {
        const budget = { left: MAX_SHEET_FILES };
        const wanted = new Set(calendarIds);
        const stillAt = options?.stillAt;
        const listFrom = stillAt ? startOfZonedDay(from, timeZone, -1) : from;
        const events = (await withTimeout(fetchEventList(listFrom, to, timeZone))).filter(
            (e) =>
                typeof e.id === 'number' &&
                e.isCanceled !== true &&
                wanted.has(Number(e.calendar?.domainIdentifier)) &&
                (!stillAt || Date.parse(e.startDate ?? '') >= from.getTime() || Date.parse(e.endDate ?? '') > stillAt.getTime()),
        );
        const parts = await Promise.all(
            events.map(async (e): Promise<AgendaEvent | null> => {
                const startMs = Date.parse(e.startDate ?? '');
                const endMs = Date.parse(e.endDate ?? '');
                if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;
                try {
                    const agenda = await withTimeout(fetchAgenda(e.id!));
                    const items = liveItems(agenda.items ?? []);
                    return {
                        eventId: e.id!,
                        calendarId: Number(e.calendar?.domainIdentifier),
                        startMs,
                        endMs,
                        items: options?.sheets ? await withSheets(e.id!, items, budget) : items,
                    };
                } catch (error) {
                    const status = httpStatus(error);
                    if (status !== 404 && status !== 403) throw error;
                    // Left out like an event without an agenda, but the player reports the missing right (Plan.md 156).
                    if (status === 403) options?.onDenied?.();
                    return null;
                }
            }),
        );
        const found = parts.filter((p): p is AgendaEvent => p !== null);
        // The names of the service groups, read once for the notes of all points (Plan.md 119); without them the notes stand alone.
        if (found.some((e) => e.items.some((i) => i.groupNotes?.length))) {
            try {
                const names = new Map((await withTimeout(fetchServiceGroups())).map((g) => [g.id, (g.name ?? '').trim()]));
                for (const e of found) for (const i of e.items) for (const n of i.groupNotes ?? []) n.name = names.get(n.serviceGroupId) ?? '';
            } catch (error) {
                console.warn('Dienstgruppen der Ablaufpläne konnten nicht geladen werden:', error);
            }
        }
        return found;
    },
    async upcomingEvents(calendarIds, from, to, timeZone, releasedCalendarIds = []) {
        const wanted = new Set(calendarIds);
        // ChurchTools lists events by their start: one that began days ago and still runs is found by asking further back.
        const since = startOfZonedDay(from, timeZone, -EVENT_DAYS_BACK);
        const [list, open] = await Promise.all([
            withTimeout(fetchEventList(since, to, timeZone)),
            publicAppointmentIds(calendarIds, releasedCalendarIds, since, to, timeZone).catch((error: unknown) => {
                console.warn('Kommende Events ohne Namen – ihre Termine konnten nicht gelesen werden:', error);
                return new Set<number>();
            }),
        ]);
        const events = list.flatMap((e): UpcomingEvent[] => {
            const startMs = Date.parse(e.startDate ?? '');
            const end = Date.parse(e.endDate ?? '');
            const endMs = Number.isNaN(end) ? startMs : end;
            const calendarId = Number(e.calendar?.domainIdentifier);
            if (e.isCanceled === true || Number.isNaN(startMs) || endMs < from.getTime() || !wanted.has(calendarId)) return [];
            return [{ calendarId, startMs, endMs, title: open.has(e.appointmentId ?? -1) ? (e.name ?? '').trim() : '' }];
        });
        // Several calendars share the list, so each keeps its own first ones: a full calendar must not push out a quiet one.
        const kept = new Map<number, number>();
        return events
            .sort((a, b) => a.startMs - b.startMs)
            .filter((e) => {
                const count = kept.get(e.calendarId) ?? 0;
                kept.set(e.calendarId, count + 1);
                return count < MAX_UPCOMING_EVENTS;
            });
    },
    async agendaPosition(eventId) {
        try {
            return parsePosition(await withTimeout(fetchLivePosition(eventId)), Date.now());
        } catch (error) {
            if (!(error instanceof LiveAgendaDeniedError)) throw error;
            console.warn(`Live-Agenda von Termin ${eventId}: keine Berechtigung – der Baustein bleibt leer.`);
            return null;
        }
    },
    async controls() {
        const { repository } = await withTimeout(getRepository());
        return withTimeout(repository.readControls());
    },
    async rehearsal() {
        const { repository } = await withTimeout(getRepository());
        return withTimeout(repository.readRehearsal());
    },
    async override(screenId) {
        const { repository } = await withTimeout(getRepository());
        return withTimeout(repository.readOverride(screenId));
    },
    async click(screenId) {
        const { repository } = await withTimeout(getRepository());
        return withTimeout(repository.readClick(screenId));
    },
    async rehearsalItem(doc) {
        const memoKey = `${doc.songId}:${doc.arrangementId}`;
        const known = rehearsalMemo.get(memoKey);
        if (known) return known;
        let song: Awaited<ReturnType<typeof fetchSong>>;
        try {
            song = await withTimeout(fetchSong(doc.songId));
        } catch (error) {
            const status = httpStatus(error);
            if (status !== 404 && status !== 403) throw error;
            return null;
        }
        const arrangement = (song.arrangements ?? []).find((a) => a.id === doc.arrangementId);
        if (!arrangement) return null;
        const { sheet, pdfOnly } = await sheetOfFiles(arrangement.files ?? []).catch((): FileSheet => ({ sheet: null }));
        const key = (arrangement.key ?? '').trim();
        const name = arrangement.isDefault === true ? '' : (arrangement.name ?? '').trim();
        const description = (arrangement.description ?? '').trim();
        const details = { ...(key ? { key } : {}), ...(name ? { arrangement: name } : {}) };
        const item: LiveItem = {
            title: (song.name ?? '').trim(),
            duration: 0,
            song: true,
            beforeEvent: false,
            ...(Object.keys(details).length ? { songDetails: details } : {}),
            arrangementId: doc.arrangementId,
            ...(description ? { arrangementDescription: description } : {}),
            ...(sheet ? { sheet } : {}),
            ...(pdfOnly ? { pdfOnly } : {}),
        };
        // Only a complete point is remembered: without its file the next change reads it again.
        if (sheet) rehearsalMemo.set(memoKey, Promise.resolve(item));
        return item;
    },
    async rooms(resourceIds, from, to, timeZone, roomTypeIds) {
        if (!resourceIds.length) return [];
        const known = new Map(roomsOf(await withTimeout(fetchResourceMasterdata()), roomTypeIds).map((r) => [r.id, r.name]));
        const parts = await Promise.all(
            resourceIds
                .filter((id) => known.has(id))
                .map(async (resourceId): Promise<RoomBookings | null> => {
                    try {
                        const raw = await withTimeout(fetchBookings(resourceId, from, to, timeZone));
                        // `to` is still inclusive at ChurchTools: cut to what touches the window.
                        const bookings = normalizeBookings(raw).filter(
                            (b) => b.resourceId === resourceId && b.start < to && b.end > from,
                        );
                        return { resourceId, name: known.get(resourceId)!, bookings };
                    } catch (error) {
                        if (httpStatus(error) !== 403) throw error;
                        console.warn(`Raum ${resourceId}: keine Leserechte (403) – übersprungen.`);
                        return null;
                    }
                }),
        );
        return parts.filter((p): p is RoomBookings => p !== null);
    },
};

/**
 * ChurchTools refuses the whole appointment request with 403 as soon as one
 * of the calendars is not readable (G35). Then each calendar is asked alone,
 * and only the forbidden ones are left out – one wrong calendar must not
 * blank a screen. The setup page names the missing right.
 */
export async function readableAppointments<T>(
    calendarIds: number[],
    fetch: (ids: number[]) => Promise<T[]>,
): Promise<T[]> {
    try {
        return await fetch(calendarIds);
    } catch (error) {
        if (httpStatus(error) !== 403 || calendarIds.length < 2) throw error;
    }
    const parts = await Promise.all(
        calendarIds.map((id) =>
            fetch([id]).catch((error: unknown) => {
                if (httpStatus(error) !== 403) throw error;
                console.warn(`Kalender ${id}: keine Leserechte (403) – übersprungen.`);
                return [] as T[];
            }),
        ),
    );
    return parts.flat();
}

/** Calendars and the time window a screen needs, over all its blocks and rules. */
export function appointmentNeeds(
    screen: ScreenDoc,
    slides: SlideDoc[],
    allowed: readonly number[] | undefined,
): { calendarIds: number[]; days: number; rooms: boolean; services: number[]; tags: boolean } {
    const ids = new Set<number>();
    let days = 1;
    const blocks = slides.flatMap((s) => s.blocks);
    for (const block of blocks) {
        if (block.type === 'appointment-list') {
            block.calendarIds.forEach((id) => ids.add(id));
            days = Math.max(days, block.horizonDays);
        }
        if (block.type === 'next-appointment' || block.type === 'countdown') {
            block.calendarIds.forEach((id) => ids.add(id));
            days = Math.max(days, 60);
        }
    }
    for (const rule of screen.schedule) {
        if (rule.kind === 'appointment') rule.calendarIds.forEach((id) => ids.add(id));
    }
    return {
        calendarIds: [...ids].sort((a, b) => a - b),
        days,
        rooms: needsAppointmentRooms(blocks),
        services: allowedServiceIds(appointmentServicesInUse(blocks), allowed),
        tags: needsAppointmentTags(blocks),
    };
}

/**
 * The days to read, whole ones in the time zone of the instance: from today, or from `pastDays` before. Appointments need the day
 * before: a rule may run on after the end of one from last night, and one that began before midnight is still going.
 */
export function appointmentWindow(now: Date, timeZone: string, days: number, pastDays = 0): { from: Date; to: Date } {
    return { from: startOfZonedDay(now, timeZone, -pastDays), to: startOfZonedDay(now, timeZone, days) };
}

/**
 * Groups and limit a screen's `posts` blocks need: one entry per distinct,
 * sorted set of chosen groups, with the largest limit among the blocks that
 * share it. Blocks without a group do not count. The caller fetches a few
 * more than `limit` – `Math.min(20, limit + 5)` – so that filtering (age,
 * expiry) still leaves enough to show.
 */
export function postNeeds(slides: SlideDoc[]): { groupIds: number[]; limit: number }[] {
    const byKey = new Map<string, { groupIds: number[]; limit: number }>();
    for (const block of slides.flatMap((s) => s.blocks)) {
        if (block.type !== 'posts' || block.groupIds.length === 0) continue;
        const groupIds = [...block.groupIds].sort((a, b) => a - b);
        const key = groupIds.join(',');
        const need = byKey.get(key);
        byKey.set(key, { groupIds, limit: Math.max(need?.limit ?? 0, block.limit) });
    }
    return [...byKey.values()];
}

/** Every post once; where two group sets share a post, the later fetch wins. */
export function mergePosts(lists: Post[][]): Post[] {
    const byId = new Map<number, Post>();
    for (const list of lists) for (const post of list) byId.set(post.id, post);
    return [...byId.values()];
}

/** The parent groups whose homepages a screen's `groups` blocks show, each once, sorted. */
export function groupNeeds(slides: SlideDoc[]): number[] {
    const ids = new Set<number>();
    for (const block of slides.flatMap((s) => s.blocks)) {
        if (block.type === 'groups' && block.parentGroupId !== undefined) ids.add(block.parentGroupId);
    }
    return [...ids].sort((a, b) => a - b);
}

/** The groups the `people` blocks of a screen read: the standard group "Infoscreen-People" and/or other groups by id (schema 1.53). */
export interface PeopleNeeds {
    standard: boolean;
    groupIds: number[];
    /** The person fields the blocks chose, each once (schema 1.54); the settings decide which of them are read. */
    personFieldKeys: string[];
}

/** Which people groups a screen shows (Plan.md 112): then the controller reads them – the standard one from the settings. */
export function peopleNeeds(slides: SlideDoc[]): PeopleNeeds {
    const ids = new Set<number>();
    const personFieldKeys = new Set<string>();
    let standard = false;
    for (const block of slides.flatMap((s) => s.blocks)) {
        if (block.type !== 'people') continue;
        if (block.sourceGroupId === undefined) standard = true;
        else ids.add(block.sourceGroupId);
        for (const key of block.personFieldKeys ?? []) personFieldKeys.add(key);
        for (const key of nameFormatKeys(block.nameFormat)) personFieldKeys.add(key);
    }
    return { standard, groupIds: [...ids].sort((a, b) => a - b), personFieldKeys: [...personFieldKeys] };
}

/** Whether a screen shows people at all. */
export const peopleAny = (needs: PeopleNeeds): boolean => needs.standard || needs.groupIds.length > 0;

/** What the settings say about people groups. */
export interface PeopleSettings {
    peopleGroupId?: number;
    peopleGroupIds?: readonly number[];
    /** The person fields an administrator released (`personFields ?? personFieldKeys`, schema 1.59); missing or empty = none. */
    personFieldKeys?: readonly string[];
}

/**
 * Reads the people groups the blocks need (Plan.md 112, Stück 2a). Only "Infoscreen-People" and the groups an administrator
 * released are read; any other group a block names comes back marked `unreleased` without a single request. A failure of
 * one read fails the whole, so the caller keeps what it had.
 */
export async function readPeopleGroups(
    needs: PeopleNeeds,
    settings: PeopleSettings,
    read: (groupId: number, personFieldKeys: string[]) => Promise<PeopleGroup>,
): Promise<PeopleGroup[]> {
    const standardId = settings.peopleGroupId;
    const released = new Set(settings.peopleGroupIds ?? []);
    // Only a field that is both chosen by a block and still released is read.
    const releasedFields = new Set(settings.personFieldKeys ?? []);
    const personFieldKeys = needs.personFieldKeys.filter((key) => releasedFields.has(key));
    const ids = new Set<number>(needs.groupIds);
    if (needs.standard && standardId !== undefined) ids.add(standardId);
    return Promise.all(
        [...ids].map(async (id) => {
            if (id !== standardId && !released.has(id)) return unreleasedPeople(id);
            const group = await read(id, personFieldKeys);
            return id === standardId ? { ...group, standard: true } : group;
        }),
    );
}

/** At most this many coming events per calendar are kept: more than one day has, so the next one is known until the next reading. */
const MAX_UPCOMING_EVENTS = 20;
/** An event that lasts longer than this is not told as running. */
const EVENT_DAYS_BACK = 7;

/** The appointments of these calendars whose name may stand on a screen for all to see. */
async function publicAppointmentIds(calendarIds: number[], released: readonly number[], from: Date, to: Date, timeZone: string): Promise<Set<number>> {
    const showable = new Set([...(await withTimeout(fetchPublicCalendars(instanceBaseUrl()))).map((c) => c.id), ...released]);
    const wanted = calendarIds.filter((id) => showable.has(id));
    if (!wanted.length) return new Set();
    const found = await readableAppointments(wanted, (ids) => withTimeout(fetchAppointments(ids, from, to, timeZone)));
    return new Set(found.filter(({ appointment }) => appointment.base.isInternal !== true).map(({ appointment }) => appointment.base.id));
}

/** The files of at most this many arrangements are read in one load (Plan.md 121 B): a service has a dozen songs, a wrong setup must not read hundreds. */
const MAX_SHEET_FILES = 40;
/** By address: the file of a song does not change under its address (it carries a hash), and a reload of the agenda must not fetch all again. */
const sheetMemo = new Map<string, Promise<SongSheet | null>>();
const warnedEvents = new Set<number>();
/** The points of the rehearsal by song and arrangement: the controller asks again only when the musicians choose another. */
const rehearsalMemo = new Map<string, Promise<LiveItem | null>>();

function loadSheet(fileUrl: string, kind: SheetKind | 'pdf'): Promise<SongSheet | null> {
    let sheet = sheetMemo.get(fileUrl);
    if (!sheet) {
        sheet =
            kind === 'pdf'
                ? withTimeout(fetchSheetFile(fileUrl)).then((data) => readPdf(fileUrl, data))
                : withTimeout(fetchSheetText(fileUrl)).then((text) => {
                      const read = readSongSheet(text, kind);
                      return read.sections.length ? read : null;
                  });
        sheetMemo.set(fileUrl, sheet);
        // A failure is not remembered: the next load tries again.
        sheet.catch(() => sheetMemo.delete(fileUrl));
    }
    return sheet;
}

/** A chord sheet has some 50 kB, a scan a few MB; what is larger holds no text worth the time of a TV. */
const MAX_PDF_BYTES = 10_000_000;

/** A PDF that took too long is tried this often in all: a busy TV may need another go, a hopeless file must not cost it every ten minutes. */
const MAX_PDF_TRIES = 3;
const pdfTries = new Map<string, number>();
/** One PDF at a time: they share one thread, and the time limit of each would run while it waits for the others. */
let pdfQueue: Promise<unknown> = Promise.resolve();

/**
 * A file that is broken, locked or too large never becomes readable: `null`, remembered. A reader that did not load and a run out of time
 * are errors, tried again with the next reading of the data.
 */
async function readPdf(fileUrl: string, data: ArrayBuffer): Promise<SongSheet | null> {
    if (data.byteLength > MAX_PDF_BYTES) return null;
    const read = await withTimeout(pdfReader());
    const pages = pdfQueue.then(() => withTimeout(read(data)));
    pdfQueue = pages.catch(() => undefined);
    try {
        return readPdfSheet(await pages);
    } catch (error) {
        console.warn('Ein PDF am Lied ließ sich nicht lesen:', error);
        if ((error as Error | null)?.name !== 'TimeoutError') return null;
        const tries = (pdfTries.get(fileUrl) ?? 0) + 1;
        pdfTries.set(fileUrl, tries);
        if (tries >= MAX_PDF_TRIES) return null;
        throw error;
    }
}

interface FileSheet {
    sheet: SongSheet | null;
    /** There are only PDFs, and none holds a text. */
    pdfOnly?: boolean;
}

/** At most this many PDFs of one arrangement are opened: some have one per instrument. */
const MAX_PDFS = 3;

/** The sheet of an arrangement's files: ChordPro, `.sng` or `.txt`; where there is none of them, the first PDF with a readable text (Plan.md 121 D). */
async function sheetOfFiles(all: readonly { name?: string | null; fileUrl?: string | null }[]): Promise<FileSheet> {
    const files = all.filter((f) => !!f.fileUrl);
    const picked = pickSheetFile(files);
    if (picked) return { sheet: await loadSheet(picked.file.fileUrl!, picked.kind) };
    const pdfs = pdfFiles(files).slice(0, MAX_PDFS);
    for (const pdf of pdfs) {
        const sheet = await loadSheet(pdf.fileUrl!, 'pdf');
        if (sheet) return { sheet };
    }
    return pdfs.length ? { sheet: null, pdfOnly: true } : { sheet: null };
}

/**
 * The sheet of one arrangement as the rehearsal shows it (Plan.md 121, "Proben"): the file read like the player does, in the key of the
 * arrangement, with the flow from its description. `null` without a readable file or where reading fails.
 */
export async function loadArrangementSheet(arrangement: SongArrangementResponse): Promise<SongSheet | null> {
    const raw = await sheetOfFiles(arrangement.files ?? [])
        .then(({ sheet }) => sheet)
        .catch(() => null);
    return raw ? arrangementSheet(raw, arrangement.key, [arrangement.description]) : null;
}

/**
 * The points of the songs with the text of their arrangement (Plan.md 121 B). One call lists all songs with their files; without
 * the right 313 it answers `403` or an empty list (G82) – then the points stay as they are, a warning once for the event.
 */
async function withSheets(eventId: number, items: LiveItem[], budget: { left: number }): Promise<LiveItem[]> {
    if (!items.some((item) => item.arrangementId !== undefined)) return items;
    let songs: Awaited<ReturnType<typeof fetchAgendaSongs>> = [];
    try {
        songs = (await withTimeout(fetchAgendaSongs(eventId))) ?? [];
    } catch (error) {
        if (httpStatus(error) !== 403) throw error;
    }
    // The answer lists every arrangement of the songs; only the ones the agenda plays are worth a download.
    const played = new Set(items.map((item) => item.arrangementId));
    const files = new Map<number, { name?: string | null; fileUrl?: string | null }[]>();
    for (const arrangement of songs.flatMap((song) => song.arrangements ?? [])) {
        const own = (arrangement.files ?? []).filter((f) => !!f.fileUrl);
        if (typeof arrangement.id === 'number' && played.has(arrangement.id) && (pickSheetFile(own) || pdfFiles(own).length)) files.set(arrangement.id, own);
    }
    if (!files.size && !warnedEvents.has(eventId)) {
        warnedEvents.add(eventId);
        console.warn(`Liedblatt von Termin ${eventId}: keine Dateien lesbar – es fehlt Datei oder Recht „Einzelne Song-Kategorien sehen“.`);
    }
    const sheets = new Map<number, FileSheet>();
    await Promise.all(
        [...files].map(async ([arrangementId, own]) => {
            if (budget.left <= 0) return;
            budget.left--;
            sheets.set(arrangementId, await sheetOfFiles(own).catch((): FileSheet => ({ sheet: null })));
        }),
    );
    // The flow may stand in the description of the arrangement (Plan.md 121 H).
    const descriptions = new Map<number, string>();
    for (const arrangement of songs.flatMap((song) => song.arrangements ?? [])) {
        const description = (arrangement.description ?? '').trim();
        if (typeof arrangement.id === 'number' && description) descriptions.set(arrangement.id, description);
    }
    return items.map((item) => {
        const { sheet = null, pdfOnly } = (item.arrangementId === undefined ? undefined : sheets.get(item.arrangementId)) ?? {};
        if (pdfOnly) return { ...item, pdfOnly };
        const description = item.arrangementId === undefined ? undefined : descriptions.get(item.arrangementId);
        return sheet ? { ...item, sheet, ...(description ? { arrangementDescription: description } : {}) } : item;
    });
}

/** Whether a `songsheet` block of the source "Ablauf" is among these slides – the player then reads the text files of the songs. */
export function sheetsNeeded(slides: SlideDoc[]): boolean {
    return slides.some((slide) => slide.blocks.some((block) => block.type === 'songsheet' && !isRehearsalSheet(block)));
}

/** The calendars the `agenda` and `songsheet` blocks (source "Ablauf") of these slides read, each once and sorted (schema 1.61, Plan.md 118). */
export function agendaNeeds(slides: SlideDoc[]): number[] {
    const ids = new Set<number>();
    for (const block of slides.flatMap((s) => s.blocks)) {
        if (block.type === 'agenda' || (block.type === 'songsheet' && !isRehearsalSheet(block))) block.calendarIds.forEach((id) => ids.add(id));
    }
    return [...ids].sort((a, b) => a - b);
}

export { agendaRuleBufferMs, agendaRuleCalendars } from './schedule';

/**
 * The rooms a screen's `rooms` blocks show, each once and sorted, and the
 * days ahead they need (1 = today, 2 = today and tomorrow, … up to 14). Blocks without
 * rooms do not count.
 */
export function roomNeeds(slides: SlideDoc[]): { resourceIds: number[]; days: number } {
    const ids = new Set<number>();
    let days = 1;
    for (const block of slides.flatMap((s) => s.blocks)) {
        if (block.type !== 'rooms' || block.rooms.length === 0) continue;
        block.rooms.forEach((r) => ids.add(r.resourceId));
        days = Math.max(days, block.days);
    }
    return { resourceIds: [...ids].sort((a, b) => a - b), days };
}
