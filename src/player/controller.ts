/**
 * Keeps a player alive on a device nobody watches (Plan.md, Risiko 2):
 * shows the last good state first, refreshes configuration and data on
 * separate jittered intervals, backs off on errors, reloads itself for newer
 * data, once a night and after half an hour of errors, and keeps showing old
 * content rather than nothing.
 */
import { reactive } from 'vue';
import { POLL_AFTER_MS, pollableEvents, type AgendaFeed, type LivePositions } from '../agenda/live';
import { isRehearsalSheet, REHEARSAL_MAX_AGE_MS, type RehearsalState } from '../agenda/songsheet';
import type { Appointment } from '../appointments/normalize';
import { pendingClicks, type ClickAction, type OverrideDoc, type RehearsalDoc } from '../agenda/control';
import type { PositionDoc } from '../model/position';
import { alertShown } from './alert';
import { effectiveAdvance, reportsPosition } from './click';
import { httpStatus, NotAuthenticatedError, retryAfterMs, WrongPersonError } from '../ct/client';
import { SchemaTooNewError } from '../model/read';
import { shownSlideIds, shownStand } from '../model/embeds';
import type { SlideDoc } from '../model/schema';
import type { PeopleGroup } from '../groups/members';
import type { HomepageGroups } from '../groups/normalize';
import { revivePosts, type Post } from '../posts/normalize';
import { reviveRooms, type RoomBookings } from '../rooms/normalize';
import type { AgendaReport } from '../model/heartbeat';
import { ScreenNotFoundError, type ContentRevisions, type LoadedScreen } from '../store/screen-repository';
import { loadCached, reviveAppointments, saveCached, type CachedState } from './cache';
import { checkClock, serverTime } from './clock';
import { agendaNeeds, agendaRuleBufferMs, agendaRuleCalendars, appointmentNeeds, appointmentWindow, groupNeeds, mergePosts, peopleAny, peopleNeeds, postNeeds, readPeopleGroups, roomNeeds, sheetsNeeded, type PlayerData } from './data';
import { createFaultLog } from './faults';
import { activeOverride, activePlaylistId, type ScheduleContext } from './schedule';
import { slideShown } from './slide-time';
import { askServiceWorkerHasPage } from './service-worker';
import { backoffDelay, INTERVALS, msUntilNightlyReload, UPCOMING_DAYS, withJitter, withTimeout } from './timing';
import { tp } from '../i18n/player';

export interface PlayerState {
    phase: 'loading' | 'running' | 'error';
    screen: LoadedScreen | null;
    appointments: Appointment[];
    posts: Post[];
    groupHomepages: HomepageGroups[];
    /** The people groups the `people` blocks name (the standard one flagged); `undefined` = no such block or not read yet. A block whose group is missing says "not set up". */
    people: PeopleGroup[] | undefined;
    /** The agendas of today for `agenda` blocks and the last positions; `undefined` = no such block or not read yet. */
    agenda: AgendaFeed | undefined;
    /**
     * The song the musicians chose for the rehearsal (Plan.md 121, "Proben"); `null` = read, no choice, "Lied beenden" or a choice older than 12 hours;
     * `undefined` = not read yet – the block then shows nothing rather than the QR code for a moment (user, 2026-11-13).
     */
    rehearsal?: RehearsalState | null;
    /** The rehearsal choice as stored, an ended or old one included, for the report to the phone page (Plan.md 148); `undefined` = not read yet. */
    rehearsalChoice?: RehearsalDoc | null;
    /** The override of this screen by the musicians (Plan.md 125 B); `undefined` = not read, `null` = none. Not in the offline cache. */
    override?: OverrideDoc | null;
    /**
     * The clicks to apply (Plan.md 124 C): a new object with every read that brings clicks or moves `seq` – the first read after the start or
     * a change of the presentation brings none and only sets `seq`. `by` and `at` are those of the click value, for "zuletzt Anna, vor 5 s" on
     * the phone page (Plan.md 124 D). Not in the offline cache.
     */
    clicks?: { playlistId: string; seq: number; actions: ClickAction[]; by?: string; at?: string };
    rooms: RoomBookings[];
    timeZone: string;
    churchName: string;
    churchLogo: string | null;
    clockConfirmed: boolean;
    /** Server time minus device time from the last clock check; 0 while none is known. */
    clockSkewMs: number;
    /** Set while the shown content is older than the last failed refresh. */
    staleSince: Date | null;
    error: string | null;
}

export interface PlayerDeps {
    now: () => Date;
    reload: () => void;
    /**
     * Whether the page itself would load again. Without a service worker (G10)
     * a reload during a network outage leaves the browser's error page – worse
     * than the old content it replaces.
     */
    canReload: () => Promise<boolean>;
    /**
     * When the player last reloaded for newer data. It must outlive the reload: a service worker whose
     * network is slow answers with its copy of the old code, which finds the newer data again (docs/Ausfall.md).
     */
    newerDataReload: { get: () => number | null; set: (ms: number) => void };
    loadCached: (slug: string) => Promise<CachedState | null>;
    saveCached: (slug: string, state: CachedState) => Promise<void>;
}

/**
 * `canReload()` for the browser. A service worker (`../sw/sw.ts`, G10) holding the page answers every reload
 * with the player – from the network, or from its copy when the network fails or brings an error or
 * maintenance page (docs/Ausfall.md). Without one, the page itself must come back as the player: a `200`
 * alone may be ChurchTools's maintenance page, and a reload into it never comes back.
 * `hasPage` is the messaging call alone, so a test can replace it without a real worker.
 */
export function createCanReload(hasPage: (url: string) => Promise<boolean> = askServiceWorkerHasPage): () => Promise<boolean> {
    return async () => {
        if (await hasPage(window.location.href)) return true;
        try {
            const response = await withTimeout(fetch(window.location.href, { cache: 'no-store' }));
            // Our bundle in the page, as `looksLikePlayerPage` (`../sw/logic.ts`) checks – not imported, so the
            // worker's code stays out of the app's bundle.
            return response.ok && (await response.text()).includes(`${import.meta.env.BASE_URL}assets/`);
        } catch {
            return false;
        }
    };
}

const NEWER_DATA_RELOAD_KEY = 'infoscreen-newer-data-reload';

export const browserDeps: PlayerDeps = {
    now: () => new Date(),
    reload: () => window.location.reload(),
    canReload: createCanReload(),
    newerDataReload: {
        get: () => {
            try {
                const value = Number(sessionStorage.getItem(NEWER_DATA_RELOAD_KEY));
                return value > 0 ? value : null;
            } catch {
                return null;
            }
        },
        set: (ms) => {
            try {
                sessionStorage.setItem(NEWER_DATA_RELOAD_KEY, String(ms));
            } catch {
                // Without storage the pause is lost with the reload – the old behaviour, no worse.
            }
        },
    },
    loadCached,
    saveCached,
};

/**
 * Which stored state the player shows: the administrators' screen revision,
 * the designers' schedule revision (schema 1.2) and the revisions of the
 * playlists it shows (1.4) – a save of content touches only those.
 */
/** Whether designers saved something the loaded screen does not show yet – content, schedule, the theme (1.9), a template it uses (1.41) or the immediate alert (1.79). */
export function contentChanged(loaded: LoadedScreen, revisions: ContentRevisions): boolean {
    if ((loaded.schedule?.revision ?? null) !== revisions.schedule) return true;
    if (revisions.theme !== undefined && themeRevision(loaded) !== revisions.theme) return true;
    if (revisions.templates !== undefined) {
        const current = revisions.templates;
        if ((loaded.templates ?? []).some((t) => current[t.id] !== t.revision)) return true;
    }
    if (revisions.alert !== undefined && alertStand(loaded) !== revisions.alert) return true;
    return loaded.playlists.some((p) => (revisions.playlists[p.id] ?? -1) !== (p.revision ?? 0));
}

function themeRevision(loaded: LoadedScreen): number | null {
    return loaded.theme ? (loaded.theme.revision ?? 0) : null;
}

/** Which immediate alert the loaded screen has; not its revision, which starts over after one was ended. */
function alertStand(loaded: LoadedScreen): string | null {
    return loaded.alert?.updatedAt ?? null;
}

function configVersion(loaded: LoadedScreen | null): string | undefined {
    if (!loaded) return undefined;
    const playlists = loaded.playlists.map((p) => `${p.id}:${p.revision ?? 0}`).join(',');
    const templates = (loaded.templates ?? []).map((t) => `${t.id}:${t.revision}`).join(',');
    return `${loaded.screen.revision}/${loaded.schedule?.revision ?? 0}/${playlists}/${themeRevision(loaded) ?? '-'}/${templates}/${alertStand(loaded) ?? '-'}`;
}

export function createPlayer(slug: string, data: PlayerData, deps: PlayerDeps = browserDeps) {
    const state = reactive<PlayerState>({
        phase: 'loading',
        screen: null,
        appointments: [],
        posts: [],
        groupHomepages: [],
        people: undefined,
        agenda: undefined,
        rooms: [],
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        churchName: '',
        churchLogo: null,
        clockConfirmed: false,
        clockSkewMs: 0,
        staleSince: null,
        error: null,
    });
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let configFailures = 0;
    let dataFailures = 0;
    let stopped = false;
    /**
     * Set by a fatal error. Data refreshes would otherwise switch the player
     * back to "running" – under a human's session they succeed – and hide
     * the error. Only a successful configuration refresh lifts it.
     */
    let blocked = false;
    /** The blocks that fail while they are drawn (Plan.md 149), for the sign of life. */
    const faults = createFaultLog();
    /** Number of the last data refresh started, and of the one shown. */
    let dataRun = 0;
    let dataShown = 0;
    let aliveStarted = false;
    let aliveTimer: ReturnType<typeof setTimeout> | undefined;
    /** True while a sign of life is on its way, and during the pause after a 403 – no extra one then. */
    let aliveBusy = false;
    /** A `beatNow` that came while a beat was under way: one more right after it. */
    let beatAgain = false;
    /** The alert the last sign of life that got through named, and how often one failed since. */
    let alertReported: string | undefined;
    let aliveFailures = 0;
    /** Start of the current run of failures, per cycle; null while it succeeds. */
    const failingSince: Record<'config' | 'data', Date | null> = { config: null, data: null };

    /**
     * The last self-healing step (Plan.md, MVP): after half an hour of nothing
     * but errors, start afresh – a stuck session or a broken state in memory
     * is gone after a reload. The counter lives in memory, so a reload that
     * does not help comes at most every half hour.
     */
    async function noteFailure(cycle: 'config' | 'data'): Promise<void> {
        const now = deps.now();
        const since = (failingSince[cycle] ??= now);
        if (now.getTime() - since.getTime() < INTERVALS.reloadAfterFailingMs) return;
        if (await deps.canReload()) {
            console.warn(`Infoscreen „${slug}": seit ${since.toISOString()} nur Fehler – lade neu.`);
            deps.reload();
        }
    }

    /** Newer data needs newer code – but at most every ten minutes, and only into a page that loads. */
    async function reloadForNewerData(): Promise<void> {
        const now = deps.now().getTime();
        const last = deps.newerDataReload.get();
        if (last !== null && last <= now && now - last < INTERVALS.newerDataReloadPauseMs) return;
        if (!(await deps.canReload())) return;
        deps.newerDataReload.set(now);
        deps.reload();
    }

    function later(ms: number, action: () => void): ReturnType<typeof setTimeout> | undefined {
        if (stopped) return undefined;
        const timer = setTimeout(() => {
            timers.delete(timer);
            action();
        }, ms);
        timers.add(timer);
        return timer;
    }

    let configTimer: ReturnType<typeof setTimeout> | undefined;
    /** One pending configuration refresh at a time, however it was triggered. */
    function scheduleConfig(ms: number): void {
        if (configTimer) {
            clearTimeout(configTimer);
            timers.delete(configTimer);
        }
        configTimer = later(ms, configCycle);
    }

    /**
     * A screen with rules waits for the first clock check before it shows
     * anything: until then only the default playlist may run, and the TV
     * would switch to the scheduled one a moment later (seen after a reload,
     * 2026-09-25). Without rules nothing depends on the clock.
     */
    function waitsForClock(loaded: LoadedScreen): boolean {
        return loaded.screen.schedule.length > 0 && !state.clockConfirmed;
    }

    /**
     * The quick check (Plan.md, 26): every 20 seconds only the revisions of
     * schedule and playlists; the whole screen is loaded at once when one of
     * them moved. Its failures are left to the full refresh, which reports
     * them – the quick check only waits longer.
     */
    async function quickCycle(): Promise<void> {
        try {
            if (state.screen && !blocked && state.phase === 'running') {
                const revisions = await data.contentRevisions(state.screen.screen.id);
                if (contentChanged(state.screen, revisions)) scheduleConfig(0);
                await overrideCheck();
            }
            later(withJitter(INTERVALS.quickCheckMs), quickCycle);
        } catch (error) {
            later(Math.max(withJitter(INTERVALS.configMs), retryAfterMs(error) ?? 0), quickCycle);
        }
    }

    /** Reads the override of the musicians (Plan.md 125 B) – only for a released screen with released presentations; a failure keeps the last one. */
    async function overrideCheck(): Promise<void> {
        const loaded = state.screen;
        if (!loaded) return;
        if (!loaded.rehearsalScreenIds?.includes(loaded.screen.id) || !loaded.rehearsalPlaylistIds?.length) {
            state.override = null;
            return;
        }
        try {
            const doc = await data.override(loaded.screen.id);
            if (JSON.stringify(doc) === JSON.stringify(state.override)) return;
            const before = playlistNow(loaded);
            state.override = doc;
            if (playlistNow(loaded) !== before) beatNow();
        } catch {
            // The last state stays; the revision check and the beat go on.
        }
    }

    function playlistNow(loaded: LoadedScreen): string {
        return activePlaylistId(loaded.screen, scheduleContext(loaded, deps.now(), state.agenda ?? { events: [], positions: {} }));
    }

    /** The context the schedule decides with, the override of the musicians included (Plan.md 125 B). */
    function scheduleContext(loaded: LoadedScreen, now: Date, agenda: AgendaFeed): ScheduleContext {
        return {
            now,
            timeZone: state.timeZone,
            clockConfirmed: state.clockConfirmed,
            appointments: state.appointments,
            agenda,
            override: {
                doc: state.override,
                release: { screenIds: loaded.rehearsalScreenIds ?? [], playlistIds: loaded.rehearsalPlaylistIds ?? [] },
            },
        };
    }

    function fail(error: unknown): void {
        if (error instanceof SchemaTooNewError) void reloadForNewerData();
        // On a TV the one who reads this can fix it: say how, not only what (G32: sessions end).
        const message =
            error instanceof NotAuthenticatedError
                ? tp.signedOut
                : error instanceof Error
                  ? error.message
                  : String(error);
        const fatal =
            error instanceof ScreenNotFoundError ||
            error instanceof NotAuthenticatedError ||
            error instanceof WrongPersonError;
        if (fatal) blocked = true;
        if (fatal || !state.screen) {
            state.phase = 'error';
            state.error = message;
        } else {
            state.staleSince ??= deps.now();
            // Still waiting for the clock, but the network fails: show what there is, with the default playlist.
            if (state.phase === 'loading') state.phase = 'running';
        }
        console.warn(`Infoscreen „${slug}":`, message);
    }

    async function refreshConfig(): Promise<void> {
        await data.assertSignedIn();
        const screen = await data.loadScreen(slug);
        if (screen.issues.length) console.warn('Beim Lesen übersprungen:', screen.issues);
        state.screen = screen;
        // The screen is there: show it, even if the calendar data fails afterwards –
        // a black TV with "Lade …" helps nobody (seen on the test instance, 2026-09-24).
        // A screen with rules waits for the clock check of `refreshData`, which follows at once.
        if (state.phase === 'loading' && !waitsForClock(screen)) state.phase = 'running';
    }

    /** What the last reading brought for the blocks "Ablauf" and "Liedblatt" (Plan.md 156), for the sign of life; `null` = no such block or not read yet. */
    let agendaReport: AgendaReport | null = null;

    /** Whether the clock was wrong at the last check, as the sign of life tells it: not measured yet – after a start from the offline copy – is not "wrong". */
    let clockWrong = false;

    /** Taken as the answer comes, not at the end of a refresh: by then the clock may have been set, and a failing calendar must not hold it back. */
    function takeClock(serverDate: string | null): void {
        const clock = checkClock(serverDate, deps.now());
        state.clockConfirmed = clock.confirmed;
        state.clockSkewMs = clock.skewMs ?? 0;
        const wrong = !clock.confirmed && state.clockSkewMs !== 0;
        if (wrong === clockWrong) return;
        clockWrong = wrong;
        // The tile says at once that the clock went wrong or is right again; before the first beat this does nothing.
        beatNow();
    }

    let measuring = false;
    /**
     * The device's clock was set, or the device slept (`createJumpWatch`): the deviation known so far may no longer hold. Until ChurchTools
     * answers the device's own time counts – NTP has most likely just put it right.
     */
    function measureClock(): void {
        state.clockSkewMs = 0;
        askClock();
    }
    function askClock(): void {
        if (measuring) return;
        measuring = true;
        data.serverDate()
            .then(takeClock, () => later(INTERVALS.clockRetryMs, askClock))
            .finally(() => (measuring = false));
    }

    async function refreshData(): Promise<void> {
        if (!state.screen || blocked) return;
        const run = ++dataRun;
        const [timeZone, churchName, , churchLogo] = await Promise.all([
            data.timeZone(),
            data.churchName(),
            data.serverDate().then(takeClock),
            // A logo is decoration: its failure keeps the last one and fails nothing else.
            data.churchLogo().catch(() => state.churchLogo),
        ]);
        const now = deps.now();
        const needs = appointmentNeeds(state.screen.screen, state.screen.slides, state.screen.allowedServiceIds ?? []);
        const window = appointmentWindow(now, timeZone, needs.days, 1);
        const appointments = needs.calendarIds.length
            ? await data.appointments(needs.calendarIds, window.from, window.to, timeZone, { rooms: needs.rooms, services: needs.services, roomTypeIds: state.screen.roomTypeIds, tags: needs.tags, releasedCalendarIds: state.screen.screenCalendarIds })
            : [];
        const postGroups = postNeeds(state.screen.slides);
        // A post fetch is decoration, like the logo: its failure keeps the last posts and fails nothing else.
        const posts = postGroups.length
            ? await Promise.all(postGroups.map((n) => data.posts(n.groupIds, Math.min(20, n.limit + 5))))
                  .then(mergePosts)
                  .catch((error: unknown) => {
                      console.warn('Beiträge konnten nicht geladen werden:', error);
                      return state.posts;
                  })
            : [];
        const parentGroupIds = groupNeeds(state.screen.slides);
        // Groups are decoration too: a failure keeps the last ones.
        const groupHomepages = parentGroupIds.length
            ? await data.groupHomepages(parentGroupIds).catch((error: unknown) => {
                  console.warn('Gruppen konnten nicht geladen werden:', error);
                  return state.groupHomepages;
              })
            : [];
        // People are decoration too: a failure keeps the last ones. Without a group set up there are none to read.
        const peopleWants = peopleNeeds(state.screen.slides);
        const deviceIds = state.screen.peopleDeviceIds ?? [];
        const people = !peopleAny(peopleWants)
            ? undefined
            : await readPeopleGroups(
                  peopleWants,
                  { peopleGroupId: state.screen.peopleGroupId, peopleGroupIds: state.screen.peopleGroupIds, personFieldKeys: state.screen.personFieldKeys },
                  (groupId, personFieldKeys) => data.people(groupId, deviceIds, true, personFieldKeys),
              ).catch((error: unknown) => {
                  console.warn('Personen konnten nicht geladen werden:', error);
                  return state.people;
              });
        // The agendas are decoration too: a failure keeps the last ones. The positions are not asked here but by `agendaCycle`.
        const agendaCalendars = [...new Set([...agendaNeeds(state.screen.slides), ...agendaRuleCalendars(state.screen.screen)])].sort((a, b) => a - b);
        let denied: AgendaReport['denied'];
        const agendaWindow = appointmentWindow(now, timeZone, 1);
        // One from last night stays as long as its position is read – not all day with its closing part.
        const stillAt = new Date(now.getTime() - Math.max(POLL_AFTER_MS, agendaRuleBufferMs(state.screen.screen)));
        const agendaRead = !agendaCalendars.length
            ? undefined
            : await data.agendaEvents(agendaCalendars, agendaWindow.from, agendaWindow.to, timeZone, { sheets: sheetsNeeded(state.screen.slides), stillAt, onDenied: () => (denied ??= 'agendas') }).catch((error: unknown) => {
                  console.warn('Ablaufpläne konnten nicht geladen werden:', error);
                  if (httpStatus(error) === 403) denied = 'events';
                  return state.agenda?.events;
              });
        // The events from today on (Plan.md 123, 154), for every calendar: one of today may be over long before the next reading of the
        // data, and the block names the next one then. One request. Decoration too: a failure keeps the last ones.
        const upcoming = agendaCalendars.length
            ? await data.upcomingEvents(agendaCalendars, agendaWindow.from, appointmentWindow(now, timeZone, UPCOMING_DAYS).to, timeZone, state.screen.screenCalendarIds).catch((error: unknown) => {
                  console.warn('Kommende Events konnten nicht geladen werden:', error);
                  if (httpStatus(error) === 403) denied = 'events';
                  return state.agenda?.upcoming;
              })
            : undefined;
        // One agenda that cannot be read must not leave the block black (user, 2026-12-30): with the list alone it names the next event.
        const agendaEvents = agendaRead ?? (upcoming ? [] : undefined);
        const agenda: AgendaFeed | undefined = agendaEvents
            ? {
                  events: agendaEvents,
                  positions: state.agenda?.positions ?? {},
                  ...(state.agenda?.controls ? { controls: state.agenda.controls } : {}),
                  ...(upcoming ? { upcoming } : {}),
              }
            : undefined;
        const roomWants = roomNeeds(state.screen.slides);
        const roomWindow = appointmentWindow(now, timeZone, roomWants.days);
        // Rooms are decoration too: a failure keeps the last bookings.
        const rooms = roomWants.resourceIds.length
            ? await data.rooms(roomWants.resourceIds, roomWindow.from, roomWindow.to, timeZone, state.screen.roomTypeIds).catch((error: unknown) => {
                  console.warn('Räume konnten nicht geladen werden:', error);
                  return state.rooms;
              })
            : [];

        // Two cycles call this: a run that a younger one overtook brings old calendars, and one that ends after a fatal error must not hide it.
        if (run < dataShown || blocked) return;
        dataShown = run;
        agendaReport = agendaCalendars.length
            ? { calendars: agendaCalendars.flatMap((id) => (upcoming ? [{ id, events: upcoming.filter((e) => e.calendarId === id).length }] : [])), ...(denied ? { denied } : {}) }
            : null;
        Object.assign(state, {
            timeZone,
            churchName,
            churchLogo,
            appointments,
            posts,
            groupHomepages,
            people,
            agenda,
            rooms,
            phase: 'running',
            staleSince: null,
            error: null,
        } satisfies Partial<PlayerState>);
        await deps.saveCached(slug, {
            screen: state.screen,
            appointments,
            posts,
            groupHomepages,
            people,
            ...(agendaRead ? { agendaEvents: agendaRead } : {}),
            ...(upcoming ? { upcomingEvents: upcoming } : {}),
            rooms,
            timeZone,
            churchName,
            churchLogo,
            savedAt: now.toISOString(),
        });
    }

    /**
     * The immediate alert (Plan.md 160) into the offline copy even when the calendar data failed: a restart without network
     * must neither miss one that was sent nor show one that was ended. After a successful refresh there is nothing to do.
     */
    async function keepAlertOffline(): Promise<void> {
        const loaded = state.screen;
        if (!loaded) return;
        const cached = await deps.loadCached(slug);
        if (!cached || alertStand(cached.screen) === alertStand(loaded)) return;
        await deps.saveCached(slug, { ...cached, screen: { ...cached.screen, alert: loaded.alert ?? null } });
    }

    async function configCycle(): Promise<void> {
        try {
            const before = configVersion(state.screen);
            await refreshConfig();
            const adopted = configVersion(state.screen) !== before;
            configFailures = 0;
            failingSince.config = null;
            const recovered = blocked;
            blocked = false;
            // A new revision may reference other calendars, and a lifted block shows content again: fetch data now.
            try {
                if (recovered || configVersion(state.screen) !== before) await refreshData();
            } finally {
                if (adopted) await keepAlertOffline();
                // The configuration is there; whether the calendar data came is none of the sign of life's business.
                const beating = aliveStarted;
                startAlive();
                // Say at once which state the screen shows now (Plan.md 111); the beat after it stays.
                if (adopted && beating) beatNow();
            }
            scheduleConfig(withJitter(INTERVALS.configMs));
        } catch (error) {
            configFailures++;
            fail(error);
            scheduleConfig(backoffDelay(30_000, configFailures, retryAfterMs(error)));
            await noteFailure('config');
        }
    }

    /**
     * The sign of life (Plan.md 59). Whatever goes wrong here touches nothing else: no state, no error
     * message, no reload, no backoff of the other cycles – the TV keeps showing its content.
     */
    async function aliveCycle(): Promise<void> {
        let wait = withJitter(INTERVALS.aliveMs);
        aliveBusy = true;
        beatAgain = false;
        let alertAt: string | undefined;
        try {
            const loaded = state.screen;
            if (loaded && !blocked) {
                const now = deps.now();
                const playlistId = activePlaylistId(loaded.screen, scheduleContext(loaded, now, state.agenda ?? { events: [], positions: {} }));
                const playlist = loaded.playlists.find((p) => p.id === playlistId);
                const contentAt = playlist ? shownStand(playlist, loaded.playlists, loaded.slides) : null;
                const broken = faults.list();
                // The live position has a right of its own (331, G81); `null` = refused.
                const noPosition = !!state.agenda?.events.some((e) => state.agenda?.positions[e.eventId] === null);
                const agenda: AgendaReport | null = agendaReport && noPosition ? { denied: 'agendas', ...agendaReport } : agendaReport;
                alertAt = alertShown(loaded.alert, serverTime(now, state.clockSkewMs), state.timeZone) ? loaded.alert.updatedAt : undefined;
                await data.reportAlive({
                    kind: 'heartbeat',
                    screen: slug,
                    at: new Date(now.getTime() + state.clockSkewMs).toISOString(),
                    version: __APP_VERSION__,
                    playlistId,
                    clockConfirmed: state.clockConfirmed,
                    // Without a measured deviation (no answer yet) nothing is known to be wrong.
                    ...(!state.clockConfirmed && state.clockSkewMs ? { clockSkewMs: state.clockSkewMs } : {}),
                    ...(contentAt ? { contentAt } : {}),
                    ...(alertAt ? { alertAt } : {}),
                    ...(broken.length ? { faults: broken } : {}),
                    ...(agenda ? { agenda } : {}),
                });
                alertReported = alertAt;
                aliveFailures = 0;
            }
        } catch (error) {
            // 403: the right to write it is not granted yet – no point in asking every five minutes.
            if (httpStatus(error) === 403) wait = INTERVALS.aliveForbiddenMs;
            // The designer waits two minutes for the word that an alert has arrived (Plan.md 160): try again soon.
            else if (alertAt && alertAt !== alertReported) wait = Math.min(wait, backoffDelay(30_000, ++aliveFailures, retryAfterMs(error)));
        }
        aliveBusy = wait === INTERVALS.aliveForbiddenMs;
        // Else the designer would learn of a new alert only with the next regular beat.
        if (!aliveBusy && beatAgain) wait = 0;
        aliveTimer = later(wait, aliveCycle);
    }

    /** An extra sign of life now: the pending beat is replaced, so the regular rhythm is not doubled. */
    function beatNow(): void {
        if (!aliveStarted || stopped) return;
        if (aliveBusy) {
            beatAgain = true;
            return;
        }
        if (aliveTimer) {
            clearTimeout(aliveTimer);
            timers.delete(aliveTimer);
        }
        void aliveCycle();
    }

    function startAlive(): void {
        if (aliveStarted || stopped) return;
        aliveStarted = true;
        void aliveCycle();
    }

    async function dataCycle(): Promise<void> {
        try {
            // The session belongs to the whole browser: someone signing in elsewhere in it would otherwise
            // have appointments and posts fetched with their rights (way B, G9).
            await data.assertSignedIn();
            await refreshData();
            dataFailures = 0;
            failingSince.data = null;
            later(withJitter(INTERVALS.dataMs), dataCycle);
        } catch (error) {
            dataFailures++;
            fail(error);
            later(backoffDelay(30_000, dataFailures, retryAfterMs(error)), dataCycle);
            await noteFailure('data');
        }
    }

    /**
     * The position of the live agenda (Plan.md 118): only while an `agenda` block is in the running presentation and an event of its
     * calendars is within half an hour before its start and an hour after its end – otherwise not a single request. A failure keeps the
     * last position and touches nothing else.
     */
    async function agendaCycle(): Promise<void> {
        let wait = withJitter(INTERVALS.agendaMs);
        try {
            const loaded = state.screen;
            const feed = state.agenda;
            if (loaded && feed && !blocked && feed.events.length) {
                const now = deps.now();
                const playlistId = activePlaylistId(loaded.screen, scheduleContext(loaded, now, feed));
                const playlist = loaded.playlists.find((p) => p.id === playlistId);
                const shown = new Set(playlist ? shownSlideIds(playlist, loaded.playlists) : []);
                const calendars = new Set([...agendaNeeds(loaded.slides.filter((s) => shown.has(s.id) && slideShown(s, serverTime(now, state.clockSkewMs), state.timeZone))), ...agendaRuleCalendars(loaded.screen)]);
                const due = pollableEvents(
                    feed.events.filter((e) => calendars.has(e.calendarId)),
                    now.getTime() + state.clockSkewMs,
                    Math.max(POLL_AFTER_MS, agendaRuleBufferMs(loaded.screen)),
                );
                if (due.length) {
                    const read = await Promise.all(due.map(async (e) => [e.eventId, await data.agendaPosition(e.eventId)] as const));
                    const positions: LivePositions = { ...(state.agenda?.positions ?? {}) };
                    for (const [eventId, position] of read) {
                        // A reset (set, then unset) is not taken over: the "Gleich" would be back and a rule would open again.
                        const old = positions[eventId];
                        positions[eventId] = old?.set && position && !position.set ? old : position;
                    }
                    if (state.agenda) state.agenda = { ...state.agenda, positions };
                }
            }
        } catch (error) {
            wait = Math.max(wait, retryAfterMs(error) ?? 0);
        }
        later(wait, agendaCycle);
    }

    /** The slides the presentation that runs now shows: switched on and within their time. */
    function shownSlides(loaded: LoadedScreen, now: Date): SlideDoc[] {
        const playlistId = activePlaylistId(loaded.screen, scheduleContext(loaded, now, state.agenda ?? { events: [], positions: {} }));
        const playlist = loaded.playlists.find((p) => p.id === playlistId);
        const shown = new Set(playlist ? shownSlideIds(playlist, loaded.playlists) : []);
        return loaded.slides.filter((s) => shown.has(s.id) && slideShown(s, serverTime(now, state.clockSkewMs), state.timeZone));
    }

    /**
     * The rehearsal choice of the musicians (Plan.md 121, "Proben"): only while a `songsheet` block with the source "Probe" is in the running
     * presentation – and then with no event needed, a rehearsal has none in the agenda. Otherwise not a single request. The song is
     * loaded again only when the musicians chose another; a choice older than {@link REHEARSAL_MAX_AGE_MS} counts as none. A failure keeps the last state.
     */
    async function rehearsalCycle(): Promise<void> {
        let wait = withJitter(INTERVALS.controlMs);
        try {
            const loaded = state.screen;
            if (loaded && !blocked && shownSlides(loaded, deps.now()).some((slide) => slide.blocks.some((b) => b.type === 'songsheet' && isRehearsalSheet(b)))) {
                const doc = await data.rehearsal();
                state.rehearsalChoice = doc;
                const before = state.rehearsal;
                if (!doc || doc.ended || deps.now().getTime() + state.clockSkewMs - Date.parse(doc.at) > REHEARSAL_MAX_AGE_MS) {
                    state.rehearsal = null;
                } else if (
                    before &&
                    before.doc.songId === doc.songId &&
                    before.doc.arrangementId === doc.arrangementId &&
                    // A song without a file is tried again with the next tap – a file uploaded meanwhile shows without a change of song.
                    (!!before.item?.sheet || before.doc.at === doc.at)
                ) {
                    state.rehearsal = { doc, item: before.item };
                } else {
                    state.rehearsal = { doc, item: await data.rehearsalItem(doc) };
                }
            }
        } catch (error) {
            wait = Math.max(wait, retryAfterMs(error) ?? 0);
        }
        later(wait, rehearsalCycle);
    }

    /**
     * The choice of the musicians (Plan.md 121 E): only while a `songsheet` block is in the running presentation and an event of its
     * calendars is in the window of {@link pollableEvents} – otherwise not a single request. A failure keeps the last choices.
     */
    async function controlCycle(): Promise<void> {
        let wait = withJitter(INTERVALS.controlMs);
        try {
            const loaded = state.screen;
            const feed = state.agenda;
            if (loaded && feed && !blocked && feed.events.length) {
                const now = deps.now();
                const calendars = new Set<number>();
                for (const slide of shownSlides(loaded, now)) {
                    for (const block of slide.blocks) if (block.type === 'songsheet' && !isRehearsalSheet(block)) block.calendarIds.forEach((id) => calendars.add(id));
                }
                const due = pollableEvents(
                    feed.events.filter((e) => calendars.has(e.calendarId)),
                    now.getTime() + state.clockSkewMs,
                    Math.max(POLL_AFTER_MS, agendaRuleBufferMs(loaded.screen)),
                );
                if (due.length) {
                    const controls = await data.controls();
                    if (state.agenda) state.agenda = { ...state.agenda, controls };
                }
            }
        } catch (error) {
            wait = Math.max(wait, retryAfterMs(error) ?? 0);
        }
        later(wait, controlCycle);
    }

    /** The `seq` of the click applied last for the presentation `clickPlaylistId`; `null` before the first read of it. */
    let clickSeq: number | null = null;
    let clickPlaylistId = '';

    /**
     * The clicks of the musicians (Plan.md 124 C): only while this screen is released for the click steering **and** the running
     * presentation is not "by time" – otherwise not a single request. What is new goes to the player in `state.clicks`; a failure keeps the
     * state and waits as long as `retryAfterMs` asks.
     */
    async function clickCycle(): Promise<void> {
        let wait = withJitter(INTERVALS.controlMs);
        try {
            const loaded = state.screen;
            if (loaded && !blocked) {
                const playlistId = playlistNow(loaded);
                const playlist = loaded.playlists.find((p) => p.id === playlistId);
                if (effectiveAdvance(playlist, loaded.screen.id, loaded.clickScreenIds) === 'time') {
                    clickSeq = null;
                    clickPlaylistId = '';
                } else {
                    // Another presentation starts afresh: what was clicked before it began is not caught up.
                    if (clickPlaylistId !== playlistId) {
                        clickPlaylistId = playlistId;
                        clickSeq = null;
                    }
                    const doc = await data.click(loaded.screen.id);
                    const result = pendingClicks(doc, clickSeq, playlistId, deps.now().getTime() + state.clockSkewMs);
                    if (clickPlaylistId === playlistId && (result.seq !== clickSeq || result.actions.length)) {
                        clickSeq = result.seq;
                        state.clicks = { playlistId, seq: result.seq, actions: result.actions, ...(doc?.by ? { by: doc.by } : {}), ...(doc ? { at: doc.at } : {}) };
                    }
                }
            }
        } catch (error) {
            wait = Math.max(wait, retryAfterMs(error) ?? 0);
        }
        later(wait, clickCycle);
    }

    let positionTimer: ReturnType<typeof setTimeout> | undefined;
    let positionPending: Omit<PositionDoc, 'kind' | 'screenId' | 'at'> | null = null;
    let positionWritten = '';
    /** Until when a write of the position waits after a `403` or another failure. */
    let positionRetryAt = 0;

    /**
     * Where this screen stands (Plan.md 124 C, 135 B), for the phone page: written to `status` only when it changed – presentation, mode,
     * rehearsal, songsheet with what the screen knows of its song (Plan.md 148) and, where clicks count, slide, black and the last click applied; a page of a list does not count, and a
     * presentation by time brings no slide – and a little later, so that several clicks in a row are one write. Only a screen released
     * for the rehearsal override or the click steering reports.
     * Whatever goes wrong here touches nothing else: it is only logged, and after a `403` the player does not ask again for a while.
     */
    function reportPosition(position: Omit<PositionDoc, 'kind' | 'screenId' | 'at'>): void {
        if (stopped || !state.screen) return;
        if (!reportsPosition(state.screen.screen.id, state.screen.rehearsalScreenIds, state.screen.clickScreenIds)) return;
        const key = JSON.stringify(position);
        if (positionPending && JSON.stringify(positionPending) === key) return;
        if (key === positionWritten) {
            // Back to what was written last: nothing pending is left to write.
            positionPending = null;
            return;
        }
        positionPending = position;
        scheduleFlush(INTERVALS.positionDebounceMs);
    }

    function scheduleFlush(ms: number): void {
        if (positionTimer) {
            clearTimeout(positionTimer);
            timers.delete(positionTimer);
        }
        positionTimer = later(ms, () => void flushPosition());
    }

    async function flushPosition(): Promise<void> {
        const loaded = state.screen;
        const position = positionPending;
        if (!loaded || !position || blocked) return;
        const now = deps.now();
        if (now.getTime() < positionRetryAt) {
            scheduleFlush(positionRetryAt - now.getTime());
            return;
        }
        positionPending = null;
        try {
            await data.reportPosition({ kind: 'position', screenId: loaded.screen.id, ...position, at: new Date(now.getTime() + state.clockSkewMs).toISOString() });
            positionWritten = JSON.stringify(position);
        } catch (error) {
            console.warn('Der Stand des Bildschirms konnte nicht gemeldet werden:', error);
            // A passing failure is tried again soon – the musicians wait for the position on stage; a `403` only after a long while.
            positionRetryAt = now.getTime() + (httpStatus(error) === 403 ? INTERVALS.aliveForbiddenMs : INTERVALS.positionRetryMs);
            // A newer state has its own timer; otherwise this one is tried again later.
            if (!positionPending) {
                positionPending = position;
                scheduleFlush(positionRetryAt - now.getTime());
            }
        }
    }

    /**
     * Whether a reload would disturb now (Plan.md 117): while the musicians override the screen for a rehearsal, or while an event of
     * the calendars of the shown `agenda` and `songsheet` blocks – or of an agenda rule – is in the window of {@link pollableEvents}.
     */
    function holdsUpdate(): boolean {
        const loaded = state.screen;
        if (!loaded) return false;
        const now = deps.now();
        const agenda = state.agenda ?? { events: [], positions: {} };
        const release = { screenIds: loaded.rehearsalScreenIds ?? [], playlistIds: loaded.rehearsalPlaylistIds ?? [] };
        if (activeOverride(loaded.screen, state.override, release, scheduleContext(loaded, now, agenda))) return true;
        if (!agenda.events.length) return false;
        const calendars = new Set([...agendaNeeds(shownSlides(loaded, now)), ...agendaRuleCalendars(loaded.screen)]);
        const due = pollableEvents(
            agenda.events.filter((e) => calendars.has(e.calendarId)),
            now.getTime() + state.clockSkewMs,
            Math.max(POLL_AFTER_MS, agendaRuleBufferMs(loaded.screen)),
        );
        return due.length > 0;
    }

    let updatePending = false;
    /** A newer version is installed (Plan.md 117): reload now – after a service or rehearsal, and only into a page that loads. */
    function newVersion(): void {
        if (updatePending || stopped) return;
        updatePending = true;
        void updateReload();
    }

    async function updateReload(): Promise<void> {
        if (!holdsUpdate() && (await deps.canReload())) deps.reload();
        else later(INTERVALS.updateRetryMs, () => void updateReload());
    }

    /** The nightly fresh start – only into a page that loads (docs/Ausfall.md); else another try in an hour. */
    async function nightlyReload(): Promise<void> {
        if (await deps.canReload()) deps.reload();
        else later(INTERVALS.nightlyRetryMs, () => void nightlyReload());
    }

    async function start(): Promise<void> {
        const cached = await deps.loadCached(slug);
        if (cached) {
            Object.assign(state, {
                screen: cached.screen,
                appointments: reviveAppointments(cached.appointments),
                posts: cached.posts ? revivePosts(cached.posts) : [],
                groupHomepages: cached.groupHomepages ?? [],
                // A state saved before 1.53 holds one group, not a list.
                people: Array.isArray(cached.people) ? cached.people : undefined,
                agenda: cached.agendaEvents || cached.upcomingEvents ? { events: cached.agendaEvents ?? [], positions: {}, ...(cached.upcomingEvents ? { upcoming: cached.upcomingEvents } : {}) } : undefined,
                rooms: cached.rooms ? reviveRooms(cached.rooms) : [],
                timeZone: cached.timeZone,
                churchName: cached.churchName,
                churchLogo: cached.churchLogo ?? null,
                phase: waitsForClock(cached.screen) ? 'loading' : 'running',
                staleSince: new Date(cached.savedAt),
            } satisfies Partial<PlayerState>);
        }
        later(msUntilNightlyReload(deps.now()), () => void nightlyReload());
        later(withJitter(INTERVALS.quickCheckMs), quickCycle);
        later(withJitter(INTERVALS.agendaMs), agendaCycle);
        later(withJitter(INTERVALS.controlMs), controlCycle);
        later(withJitter(INTERVALS.controlMs), rehearsalCycle);
        later(withJitter(INTERVALS.controlMs), clickCycle);
        await configCycle();
        // A reload in the middle of a rehearsal (the nightly one included) keeps it, instead of showing the schedule until the first quick check.
        await overrideCheck();
        // Cached content or a failed first load: fetch data now, not in ten minutes.
        if (state.staleSince !== null || state.phase !== 'running') await dataCycle();
        else later(withJitter(INTERVALS.dataMs), dataCycle);
    }

    /** Someone saved: look at the configuration now instead of at the next interval. */
    function refreshNow(): void {
        if (!stopped) scheduleConfig(0);
    }

    function stop(): void {
        stopped = true;
        timers.forEach(clearTimeout);
        timers.clear();
    }

    return { state, start, stop, refreshNow, measureClock, newVersion, reportPosition, faults };
}
