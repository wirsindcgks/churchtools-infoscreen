import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotAuthenticatedError, WrongPersonError } from '../ct/client';
import type { Appointment } from '../appointments/normalize';
import { SchemaTooNewError } from '../model/read';
import { DEMO_BUNDLE } from '../dev/demo';
import { DEFAULT_THEME, type Block, type AlertDoc, SCHEMA_VERSION } from '../model/schema';
import { makeTemplate } from '../model/testing';
import type { Group, HomepageGroups } from '../groups/normalize';
import type { Post } from '../posts/normalize';
import type { RoomBookings } from '../rooms/normalize';
import { ScreenNotFoundError, type LoadedScreen } from '../store/screen-repository';
import type { CachedState } from './cache';
import { contentChanged, createCanReload, createPlayer, type PlayerDeps } from './controller';
import type { AgendaEvent, LivePosition } from '../agenda/live';
import { liveItems } from '../agenda/live';
import type { PlayerData } from './data';
import type { ClickDoc } from '../agenda/control';
import type { PositionDoc } from '../model/position';
import { askServiceWorkerHasPage } from './service-worker';
import { activePlaylistId } from './schedule';
import { INTERVALS } from './timing';

const NOW = new Date('2026-10-04T08:00:00Z');
const loaded = (revision = 1): LoadedScreen => ({
    schedule: null,
    ...DEMO_BUNDLE,
    screen: { ...DEMO_BUNDLE.screen, revision },
    media: [],
    allowedServiceIds: [],
    issues: [],
});

/** The demo screen with a `posts` block on its first slide, needing group 31. */
const postsBlock: Block = {
    id: 'posts',
    type: 'posts',
    x: 0,
    y: 0,
    width: 1400,
    height: 700,
    groupIds: [31],
    limit: 3,
    maxAgeDays: 30,
    layout: 'card',
    showImage: true,
    showAuthor: false,
    showGroup: true,
    showTitle: true,
    showText: true,
    showDate: true,
    imageFit: 'cover',
    imageFocus: 'center',
    style: { fontFamily: 'sans', fontSize: 56, fontWeight: 400, color: '#fff', align: 'left' },
};
const withPosts = (): LoadedScreen => {
    const base = loaded();
    const [first, ...rest] = base.slides;
    if (!first) return base;
    return { ...base, slides: [{ ...first, blocks: [...first.blocks, postsBlock] }, ...rest] };
};
const samplePost: Post = {
    id: 4,
    groupId: 31,
    groupName: 'ISD-Beitragstest',
    color: '#14b8a6',
    groupInitials: 'I',
    groupImageUrl: null,
    title: 'Biete Akkuschrauber',
    content: 'Text',
    publishedAt: NOW,
    expiresAt: null,
    author: 'Erika Beispiel',
    imageUrl: null,
    imageRatio: null,
};

/** A `groups` block showing the homepage at group 10, as on the test instance (G40). */
const groupsBlock: Block = {
    id: 'groups',
    type: 'groups',
    x: 0,
    y: 0,
    width: 1400,
    height: 700,
    parentGroupId: 10,
    groupIds: [],
    sort: 'weekday',
    layout: 'card',
    perPage: 1,
    show: { name: true, image: true, when: true, targetGroup: true, category: true, note: true, leaders: false, leaderImages: false, places: true, qr: true },
    style: { fontFamily: 'sans', fontSize: 56, fontWeight: 400, color: '#fff', align: 'left' },
};
const withGroups = (): LoadedScreen => {
    const base = loaded();
    const [first, ...rest] = base.slides;
    if (!first) return base;
    return { ...base, slides: [{ ...first, blocks: [...first.blocks, groupsBlock] }, ...rest] };
};
const sampleGroup: Group = {
    id: 8,
    name: 'Kinderkirche',
    note: '',
    imageUrl: null,
    weekday: 'Sonntag',
    weekdaySort: 6,
    meetingTime: '10:00',
    targetGroup: '',
    category: '',
    color: '#84cc16',
    leaders: [{ name: 'Erika Beispiel', imageUrl: null }],
    freePlaces: null,
    waitinglist: false,
    publicUrl: 'https://example.church.tools/publicgroup/8',
};
const sampleHomepages: HomepageGroups[] = [{ parentGroupId: 10, groups: [sampleGroup] }];

/** A `rooms` block showing rooms 1 and 3, as in the made-up church. */
const roomsBlock: Block = {
    id: 'raeume',
    type: 'rooms',
    x: 0,
    y: 0,
    width: 1400,
    height: 700,
    rooms: [
        { resourceId: 1, hint: '', showTitles: true },
        { resourceId: 3, hint: '', showTitles: true },
    ],
    layout: 'overview',
    days: 2,
    style: { fontFamily: 'sans', fontSize: 44, fontWeight: 400, color: '#fff', align: 'left' },
};
const withRooms = (): LoadedScreen => {
    const base = loaded();
    const [first, ...rest] = base.slides;
    if (!first) return base;
    return { ...base, slides: [{ ...first, blocks: [...first.blocks, roomsBlock] }, ...rest] };
};
const sampleRooms: RoomBookings[] = [
    {
        resourceId: 1,
        name: 'Saal',
        bookings: [{ id: 1, resourceId: 1, title: 'Gottesdienst', start: new Date('2026-10-03T19:00:00Z'), end: new Date('2026-10-03T20:00:00Z'), allDay: false }],
    },
];

function fakeData(overrides: Partial<PlayerData> = {}): PlayerData {
    return {
        assertSignedIn: vi.fn(async () => {}),
        loadScreen: vi.fn(async () => loaded()),
        // Nothing new: the demo playlist at revision 1, no schedule document.
        contentRevisions: vi.fn(async () => ({ schedule: null, playlists: { 'demo-playlist': 1 } })),
        timeZone: vi.fn(async () => 'Europe/Berlin'),
        churchName: vi.fn(async () => 'Gemeinde'),
        churchLogo: vi.fn(async () => null),
        serverDate: vi.fn(async () => NOW.toUTCString()),
        appointments: vi.fn(async () => []),
        posts: vi.fn(async () => []),
        groupHomepages: vi.fn(async () => []),
        people: vi.fn(async (groupId: number) => ({ groupId, denied: false, people: [], roles: [], fields: [] })),
        agendaEvents: vi.fn(async () => []),
        upcomingEvents: vi.fn(async () => []),
        agendaPosition: vi.fn(async () => null),
        controls: vi.fn(async () => ({})),
        rehearsal: vi.fn(async () => null),
        override: vi.fn(async () => null),
        click: vi.fn(async () => null),
        rehearsalItem: vi.fn(async () => null),
        rooms: vi.fn(async () => []),
        reportAlive: vi.fn(async () => {}),
        reportPosition: vi.fn(async () => {}),
        ...overrides,
    };
}

function fakeDeps(cached: CachedState | null = null) {
    const deps: PlayerDeps & { saved: CachedState[] } = {
        now: () => NOW,
        reload: vi.fn(),
        canReload: vi.fn(async () => true),
        newerDataReload: { get: vi.fn((): number | null => null), set: vi.fn() },
        loadCached: async () => cached,
        saveCached: async (_slug, state) => {
            deps.saved.push(state);
        },
        saved: [],
    };
    return deps;
}

/** The demo screen with a rule – which playlist runs then depends on the clock. */
const scheduled = (): LoadedScreen => {
    const base = loaded();
    const rule = { kind: 'time' as const, playlistId: 'demo-playlist', weekdays: [1, 2, 3, 4, 5, 6, 7], from: '00:00', to: '23:59' };
    return { ...base, screen: { ...base.screen, schedule: [rule] } };
};

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((r) => (resolve = r));
    return { promise, resolve };
}

/** An `agenda` block on the first slide, reading calendar 2 (schema 1.61, Plan.md 118). */
const withAgenda = (): LoadedScreen => {
    const base = loaded();
    const [first, ...rest] = base.slides;
    const block: Block = {
        id: 'ablauf',
        type: 'agenda',
        x: 0,
        y: 0,
        width: 1500,
        height: 500,
        calendarIds: [2],
        showCountdown: true,
        showDelay: true,
        showNext: true,
        showNote: false,
        showResponsible: false,
        showSong: true,
        showSignal: true,
        showClock: false,
        style: { fontFamily: 'sans', fontSize: 96, fontWeight: 700, color: '#fff', align: 'left' },
    };
    return { ...base, slides: first ? [{ ...first, blocks: [...first.blocks, block] }, ...rest] : base.slides };
};

describe('player controller', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('checks every 20 s whether designers saved, and loads the screen only when they did (Plan.md 26)', async () => {
        const revisions = { schedule: null as number | null, playlists: { 'demo-playlist': 1 } };
        const data = fakeData({ contentRevisions: vi.fn(async () => revisions) });
        const player = createPlayer('demo', data, fakeDeps());
        await player.start();
        const loads = () => vi.mocked(data.loadScreen).mock.calls.length;
        expect(loads()).toBe(1);

        await vi.advanceTimersByTimeAsync(60_000);
        expect(vi.mocked(data.contentRevisions).mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(loads()).toBe(1); // nothing changed: no full load before the 2-minute refresh

        // A designer saves the playlist: within one quick check the screen is loaded again.
        revisions.playlists = { 'demo-playlist': 2 };
        vi.mocked(data.loadScreen).mockResolvedValue({
            ...loaded(),
            playlists: loaded().playlists.map((p) => ({ ...p, revision: 2 })),
        });
        await vi.advanceTimersByTimeAsync(25_000);
        expect(loads()).toBe(2);
        await vi.advanceTimersByTimeAsync(25_000);
        expect(loads()).toBe(2); // and then rests again
        player.stop();
    });

    it('notices a new schedule the same way, and a failing quick check fails nothing', async () => {
        const contentRevisions = vi
            .fn<PlayerData['contentRevisions']>()
            .mockRejectedValueOnce(new Error('Network Error'))
            .mockResolvedValue({ schedule: 1, playlists: { 'demo-playlist': 1 } });
        const data = fakeData({ contentRevisions });
        const player = createPlayer('demo', data, fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(25_000);
        expect(player.state.staleSince).toBeNull(); // the quick check reports nothing itself
        await vi.advanceTimersByTimeAsync(2 * 60_000 + 30_000);
        expect(vi.mocked(data.loadScreen).mock.calls.length).toBeGreaterThanOrEqual(2);
        player.stop();
    });

    it('notices a changed theme the same way (Plan.md 27), and ignores data from before themes', async () => {
        const base = loaded();
        expect(contentChanged(base, { schedule: null, playlists: { 'demo-playlist': 1 } })).toBe(false);
        expect(contentChanged(base, { schedule: null, playlists: { 'demo-playlist': 1 }, theme: null })).toBe(false);
        expect(contentChanged(base, { schedule: null, playlists: { 'demo-playlist': 1 }, theme: 1 })).toBe(true);
        const themed = { ...base, theme: { ...DEFAULT_THEME, revision: 1 } };
        expect(contentChanged(themed, { schedule: null, playlists: { 'demo-playlist': 1 }, theme: 1 })).toBe(false);
        expect(contentChanged(themed, { schedule: null, playlists: { 'demo-playlist': 1 }, theme: 2 })).toBe(true);
    });

    it('notices a changed or vanished template, and ignores data from before templates (Plan.md 87)', () => {
        const base = { ...loaded(), templates: [makeTemplate({ id: 'kopf', revision: 2 })] };
        const at = (templates?: Record<string, number>) => ({ schedule: null, playlists: { 'demo-playlist': 1 }, templates });
        expect(contentChanged(base, at({ kopf: 2 }))).toBe(false);
        expect(contentChanged(base, at({ kopf: 3 }))).toBe(true);
        expect(contentChanged(base, at({}))).toBe(true);
        expect(contentChanged(base, at(undefined))).toBe(false);
        expect(contentChanged(loaded(), at({ other: 1 }))).toBe(false); // a template no loaded slide uses
    });

    it('loads the screen again after a template changed, and fetches the data then (Plan.md 87)', async () => {
        const first = { ...loaded(), templates: [makeTemplate({ id: 'kopf', revision: 1 })] };
        const revisions = { schedule: null as number | null, playlists: { 'demo-playlist': 1 }, templates: { kopf: 1 } };
        const data = fakeData({ loadScreen: vi.fn(async () => first), contentRevisions: vi.fn(async () => revisions) });
        const player = createPlayer('demo', data, fakeDeps());
        await player.start();
        const loads = () => vi.mocked(data.loadScreen).mock.calls.length;
        const fetches = () => vi.mocked(data.appointments).mock.calls.length;
        await vi.advanceTimersByTimeAsync(25_000);
        expect(loads()).toBe(1);

        revisions.templates = { kopf: 2 };
        vi.mocked(data.loadScreen).mockResolvedValue({ ...first, templates: [makeTemplate({ id: 'kopf', revision: 2 })] });
        const before = fetches();
        await vi.advanceTimersByTimeAsync(25_000);
        expect(loads()).toBe(2);
        expect(fetches()).toBeGreaterThan(before);
        player.stop();
    });

    it('shows a screen with rules only after the first clock check, not the default playlist first', async () => {
        const clock = deferred<string>();
        const player = createPlayer(
            'demo',
            fakeData({ loadScreen: vi.fn(async () => scheduled()), serverDate: () => clock.promise }),
            fakeDeps(),
        );
        const started = player.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.screen).not.toBeNull();
        expect(player.state.phase).toBe('loading');
        clock.resolve(NOW.toUTCString());
        await started;
        expect(player.state).toMatchObject({ phase: 'running', clockConfirmed: true });
        player.stop();
    });

    it('waits with the cached state too, but shows it with the default playlist when the network fails', async () => {
        const cached: CachedState = {
            screen: scheduled(),
            appointments: [],
            timeZone: 'Europe/Berlin',
            churchName: 'Gemeinde',
            churchLogo: null,
            savedAt: NOW.toISOString(),
        };
        const offline = () => Promise.reject(new Error('Network Error'));
        const player = createPlayer(
            'demo',
            fakeData({ assertSignedIn: offline, timeZone: offline }),
            fakeDeps(cached),
        );
        await player.start();
        expect(player.state.phase).toBe('running');
        expect(player.state.clockConfirmed).toBe(false); // so the default playlist runs
        expect(player.state.staleSince).not.toBeNull();
        player.stop();
    });

    it('shows a screen without rules at once, before its data', async () => {
        const clock = deferred<string>();
        const player = createPlayer('demo', fakeData({ serverDate: () => clock.promise }), fakeDeps());
        const started = player.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.phase).toBe('running');
        clock.resolve(NOW.toUTCString());
        await started;
        player.stop();
    });

    it('loads screen and data and confirms the clock', async () => {
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData(), deps);
        await player.start();
        expect(player.state.phase).toBe('running');
        expect(player.state.churchName).toBe('Gemeinde');
        expect(player.state.clockConfirmed).toBe(true);
        expect(deps.saved).toHaveLength(1);
        player.stop();
    });

    it('keeps the last logo when the logo cannot be fetched, and fails nothing else', async () => {
        const churchLogo = vi
            .fn<PlayerData['churchLogo']>()
            .mockResolvedValueOnce('https://gemeinde.example/images/109/abc')
            .mockRejectedValue(new Error('Network Error'));
        const player = createPlayer('demo', fakeData({ churchLogo }), fakeDeps());
        await player.start();
        expect(player.state.churchLogo).toBe('https://gemeinde.example/images/109/abc');
        await vi.advanceTimersByTimeAsync(15 * 60_000);
        expect(churchLogo.mock.calls.length).toBeGreaterThan(1);
        expect(player.state.churchLogo).toBe('https://gemeinde.example/images/109/abc');
        expect(player.state.staleSince).toBeNull();
        player.stop();
    });

    it('asks only for the calendars the blocks use', async () => {
        const data = fakeData();
        const player = createPlayer('demo', data, fakeDeps());
        await player.start();
        expect(vi.mocked(data.appointments).mock.calls[0]?.[0]).toEqual([1, 2, 3]);
        player.stop();
    });

    it('fetches the posts a posts block needs, a few more than its limit, and saves them offline', async () => {
        const posts = vi.fn<PlayerData['posts']>(async () => [samplePost]);
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withPosts(), posts }), deps);
        await player.start();
        expect(posts).toHaveBeenCalledWith([31], 8); // Math.min(20, 3 + 5)
        expect(player.state.posts).toEqual([samplePost]);
        expect(deps.saved[0]?.posts).toEqual([samplePost]);
        player.stop();
    });

    it('keeps the last posts when they cannot be fetched, and lets the data cycle succeed anyway', async () => {
        const posts = vi
            .fn<PlayerData['posts']>()
            .mockResolvedValueOnce([samplePost])
            .mockRejectedValue(new Error('Network Error'));
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withPosts(), posts }), fakeDeps());
        await player.start();
        expect(player.state.posts).toEqual([samplePost]);
        await vi.advanceTimersByTimeAsync(15 * 60_000);
        expect(player.state.posts).toEqual([samplePost]); // kept, not cleared
        expect(player.state.phase).toBe('running');
        expect(player.state.staleSince).toBeNull();
        player.stop();
    });

    it('fetches the homepages the groups blocks need and saves their groups offline (Plan.md 43)', async () => {
        const groupHomepages = vi.fn<PlayerData['groupHomepages']>(async () => sampleHomepages);
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withGroups(), groupHomepages }), deps);
        await player.start();
        expect(groupHomepages).toHaveBeenCalledWith([10]);
        expect(player.state.groupHomepages).toEqual(sampleHomepages);
        expect(deps.saved[0]?.groupHomepages).toEqual(sampleHomepages);
        player.stop();
    });

    it('fetches the rooms the rooms blocks need for their days, and saves the bookings offline (Plan.md 46)', async () => {
        const rooms = vi.fn<PlayerData['rooms']>(async () => sampleRooms);
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withRooms(), rooms }), deps);
        await player.start();
        expect(rooms).toHaveBeenCalledTimes(1);
        const [ids, from, to, timeZone] = rooms.mock.calls[0]!;
        expect(ids).toEqual([1, 3]);
        expect(timeZone).toBe('Europe/Berlin');
        expect(to.getTime() - from.getTime()).toBeGreaterThanOrEqual(47 * 3600_000); // two days
        expect(player.state.rooms).toEqual(sampleRooms);
        expect(deps.saved[0]?.rooms).toEqual(sampleRooms);
        player.stop();
    });

    const agendaEvent = (startOffsetMs: number, eventId = 1): AgendaEvent => ({
        eventId,
        calendarId: 2,
        startMs: NOW.getTime() + startOffsetMs,
        endMs: NOW.getTime() + startOffsetMs + 3600_000,
        items: liveItems([{ title: 'Begrüßung', duration: 300 }, { title: 'Predigt', duration: 1800 }]),
    });
    const samplePosition: LivePosition = { index: 1, set: true, switchMs: NOW.getTime(), addSeconds: 0, offsetMs: 0 };

    it('reads the events of today with their agenda only for an agenda block, and keeps them – but never the position – for offline use (Plan.md 118)', async () => {
        const agendaEvents = vi.fn<PlayerData['agendaEvents']>(async () => [agendaEvent(600_000)]);
        const without = createPlayer('demo', fakeData({ agendaEvents }), fakeDeps());
        await without.start();
        expect(agendaEvents).not.toHaveBeenCalled();
        expect(without.state.agenda).toBeUndefined();
        without.stop();

        const deps = fakeDeps();
        const agendaPosition = vi.fn<PlayerData['agendaPosition']>(async () => samplePosition);
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents, agendaPosition }), deps);
        await player.start();
        expect(agendaEvents).toHaveBeenCalledWith([2], expect.any(Date), expect.any(Date), 'Europe/Berlin', { sheets: false, stillAt: expect.any(Date), onDenied: expect.any(Function) });
        expect(player.state.agenda?.events).toHaveLength(1);
        expect(deps.saved[0]?.agendaEvents).toHaveLength(1);
        // The position arrives with the fast loop and is not part of what is saved.
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 1.5);
        expect(player.state.agenda?.positions[1]).toEqual(samplePosition);
        expect(JSON.stringify(deps.saved)).not.toContain('switchMs');
        player.stop();
    });

    it('asks for the position every few seconds, but only within half an hour before to an hour after an event (Plan.md 118)', async () => {
        const agendaPosition = vi.fn<PlayerData['agendaPosition']>(async () => samplePosition);
        const near = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(20 * 60_000)], agendaPosition }), fakeDeps());
        await near.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 3);
        expect(agendaPosition.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(agendaPosition).toHaveBeenCalledWith(1);
        near.stop();

        agendaPosition.mockClear();
        const far = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(3 * 3600_000), agendaEvent(-3 * 3600_000, 2)], agendaPosition }), fakeDeps());
        await far.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 3);
        expect(agendaPosition).not.toHaveBeenCalled();
        far.stop();
    });

    /** The agenda example turned into a `songsheet` block of calendar 2 instead of the `agenda` one. */
    const withSongsheet = (): LoadedScreen => {
        const base = withAgenda();
        return {
            ...base,
            slides: base.slides.map((slide) => ({
                ...slide,
                blocks: slide.blocks.map((b) => (b.type === 'agenda' ? ({ ...b, type: 'songsheet', showChords: true } as unknown as Block) : b)),
            })),
        };
    };

    it('asks for the choice of the musicians only with a songsheet in the presentation and an event in the window (Plan.md 121 E)', async () => {
        const controls = vi.fn<PlayerData['controls']>(async () => ({ 1: { eventId: 1, itemIndex: 1, section: 2, at: NOW.toISOString() } }));
        const near = createPlayer('demo', fakeData({ loadScreen: async () => withSongsheet(), agendaEvents: async () => [agendaEvent(20 * 60_000)], controls }), fakeDeps());
        await near.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(controls.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(near.state.agenda?.controls?.[1]?.section).toBe(2);
        near.stop();

        controls.mockClear();
        const far = createPlayer('demo', fakeData({ loadScreen: async () => withSongsheet(), agendaEvents: async () => [agendaEvent(3 * 3600_000)], controls }), fakeDeps());
        await far.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        const plain = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(20 * 60_000)], controls }), fakeDeps());
        await plain.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(controls).not.toHaveBeenCalled();
        far.stop();
        plain.stop();
    });

    /** The songsheet of `withSongsheet` with the source "Probe". */
    const withRehearsal = (): LoadedScreen => {
        const base = withSongsheet();
        return { ...base, slides: base.slides.map((slide) => ({ ...slide, blocks: slide.blocks.map((b) => (b.type === 'songsheet' ? { ...b, source: 'rehearsal' as const } : b)) })) };
    };
    const rehearsalDoc = (songId = 7, at: Date = NOW) => ({ kind: 'rehearsal' as const, songId, arrangementId: 70 + songId, section: 1, at: at.toISOString() });
    const rehearsalLiveItem = { title: 'Lied', duration: 0, song: true, beforeEvent: false };

    it('reads the rehearsal choice only for a songsheet with the source "Probe", without any event (Plan.md 121, "Proben")', async () => {
        const rehearsal = vi.fn<PlayerData['rehearsal']>(async () => rehearsalDoc());
        const rehearsalItem = vi.fn<PlayerData['rehearsalItem']>(async () => rehearsalLiveItem);
        const withEvent = createPlayer('demo', fakeData({ loadScreen: async () => withSongsheet(), agendaEvents: async () => [agendaEvent(20 * 60_000)], rehearsal, rehearsalItem }), fakeDeps());
        await withEvent.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        const plain = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), rehearsal, rehearsalItem }), fakeDeps());
        await plain.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(rehearsal).not.toHaveBeenCalled();
        withEvent.stop();
        plain.stop();

        const agendaEvents = vi.fn<PlayerData['agendaEvents']>(async () => []);
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withRehearsal(), agendaEvents, rehearsal, rehearsalItem }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(agendaEvents).not.toHaveBeenCalled();
        expect(rehearsal.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(player.state.rehearsal?.doc.songId).toBe(7);
        expect(player.state.rehearsal?.item?.title).toBe('Lied');
        player.stop();
    });

    it('loads the song of the rehearsal only when the musicians choose another, and counts an old choice as none (Plan.md 121, "Proben")', async () => {
        let doc: ReturnType<typeof rehearsalDoc> | null = rehearsalDoc(7);
        const rehearsalItem = vi.fn<PlayerData['rehearsalItem']>(async () => rehearsalLiveItem);
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withRehearsal(), rehearsal: async () => doc, rehearsalItem }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(rehearsalItem).toHaveBeenCalledTimes(1);

        // Another part of the same song: the doc is new, the song stays.
        doc = { ...rehearsalDoc(7), section: 3 };
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(rehearsalItem).toHaveBeenCalledTimes(1);
        expect(player.state.rehearsal?.doc.section).toBe(3);

        doc = rehearsalDoc(8);
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(rehearsalItem).toHaveBeenCalledTimes(2);

        // "Lied beenden": no song any more, nothing loaded.
        doc = { kind: 'rehearsal', songId: 0, arrangementId: 0, section: 0, at: NOW.toISOString(), ended: true } as unknown as ReturnType<typeof rehearsalDoc>;
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(player.state.rehearsal).toBeNull();
        expect(rehearsalItem).toHaveBeenCalledTimes(2);
        // The end itself is kept for the report to the phones (Plan.md 148).
        expect(player.state.rehearsalChoice?.ended).toBe(true);

        doc = rehearsalDoc(8);
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(player.state.rehearsal?.doc.songId).toBe(8);

        doc = rehearsalDoc(9, new Date(NOW.getTime() - 13 * 3600_000));
        await vi.advanceTimersByTimeAsync(INTERVALS.controlMs * 3);
        expect(player.state.rehearsal).toBeNull();
        expect(rehearsalItem).toHaveBeenCalledTimes(3);
        player.stop();
    });

    it('asks for the events of the next eight weeks from today on, also where today has an agenda, and survives a failure (Plan.md 123, 154)', async () => {
        const next = [{ calendarId: 2, startMs: NOW.getTime() + 3 * 86_400_000, endMs: NOW.getTime() + 3 * 86_400_000 + 3_600_000, title: 'Gottesdienst' }];
        const upcomingEvents = vi.fn<PlayerData['upcomingEvents']>(async () => next);
        // Today's event may be over long before the next reading of the data (first test, 2026-11-11): the next one is asked all the same.
        const busy = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(0)], upcomingEvents }), fakeDeps());
        await busy.start();
        expect(upcomingEvents).toHaveBeenCalledTimes(1);
        busy.stop();
        upcomingEvents.mockClear();

        const idle = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [], upcomingEvents }), fakeDeps());
        await idle.start();
        expect(upcomingEvents).toHaveBeenCalledWith([2], expect.any(Date), expect.any(Date), 'Europe/Berlin', undefined);
        const [, from, to] = upcomingEvents.mock.calls[0]!;
        expect(from.getTime()).toBeLessThanOrEqual(NOW.getTime());
        expect(to.getTime() - from.getTime()).toBeGreaterThanOrEqual(55 * 86_400_000);
        expect(idle.state.agenda?.upcoming).toEqual(next);
        idle.stop();

        // The released calendars go along: the names depend on them. And the list survives a restart without network.
        const released: LoadedScreen = { ...withAgenda(), screenCalendarIds: [2] };
        const deps = fakeDeps();
        const online = createPlayer('demo', fakeData({ loadScreen: async () => released, agendaEvents: async () => [], upcomingEvents }), deps);
        await online.start();
        expect(upcomingEvents.mock.lastCall![4]).toEqual([2]);
        online.stop();
        const saved = deps.saved.at(-1)!;
        expect(saved.upcomingEvents).toEqual(next);
        const gone = async () => Promise.reject(new Error('Netz'));
        const offline = createPlayer('demo', fakeData({ loadScreen: gone, agendaEvents: gone, upcomingEvents: gone }), fakeDeps(saved));
        await offline.start();
        expect(offline.state.agenda?.upcoming).toEqual(next);
        offline.stop();

        const broken = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [], upcomingEvents: async () => Promise.reject(new Error('Netz')) }), fakeDeps());
        await broken.start();
        expect(broken.state.phase).toBe('running');
        expect(broken.state.agenda?.upcoming).toBeUndefined();
        broken.stop();
    });

    it('keeps the last position when a reading fails, and notes a missing right as null (Plan.md 118)', async () => {
        const agendaPosition = vi.fn<PlayerData['agendaPosition']>().mockResolvedValueOnce(samplePosition).mockRejectedValue(new Error('Netz'));
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(0)], agendaPosition }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 3);
        expect(agendaPosition.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(player.state.agenda?.positions[1]).toEqual(samplePosition);
        player.stop();

        const denied = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(0)], agendaPosition: async () => null }), fakeDeps());
        await denied.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 1.5);
        expect(denied.state.agenda?.positions[1]).toBeNull();
        denied.stop();
    });

    /** No `agenda` block, but a rule that ends with the agenda of calendar 2 (Plan.md 118, Stück 4). */
    const withAgendaRule = (): LoadedScreen => {
        const base = loaded();
        const rule = {
            kind: 'appointment' as const,
            playlistId: base.screen.defaultPlaylistId,
            calendarIds: [2],
            minutesBefore: 30,
            minutesAfter: 30,
            from: { anchor: 'start' as const, minutes: -30 },
            to: { anchor: 'agendaEnd' as const, minutes: 30 },
        };
        return { ...base, screen: { ...base.screen, schedule: [rule] } };
    };

    it('keeps the playlist of a rule running after midnight for an appointment that ended the evening before', async () => {
        const base = loaded();
        const rule = { kind: 'appointment' as const, playlistId: 'nachher', calendarIds: [2], minutesBefore: 0, minutesAfter: 0, from: { anchor: 'end' as const, minutes: 0 }, to: { anchor: 'end' as const, minutes: 30 } };
        const screen = { ...base, screen: { ...base.screen, schedule: [rule] } };
        const mass = { calendarId: 2, start: new Date('2026-12-24T21:30:00Z'), end: new Date('2026-12-24T22:45:00Z'), tagIds: [] } as unknown as Appointment;
        // As ChurchTools answers: nothing that ended before `from`.
        const appointments = vi.fn<PlayerData['appointments']>(async (_ids, from) => (mass.end >= from ? [mass] : []));
        // 0:05 in Berlin, twenty minutes after the end.
        const night = new Date('2026-12-24T23:05:00Z');
        const player = createPlayer('demo', fakeData({ loadScreen: async () => screen, appointments, serverDate: async () => night.toUTCString() }), { ...fakeDeps(), now: () => night });
        await player.start();
        const context = { now: night, timeZone: 'Europe/Berlin', clockConfirmed: true, appointments: player.state.appointments };
        expect(activePlaylistId(screen.screen, context)).toBe('nachher');
        player.stop();
    });

    it('loads and reads the agenda for a rule that ends with it, without an agenda block (Plan.md 118)', async () => {
        const agendaEvents = vi.fn<PlayerData['agendaEvents']>(async () => [agendaEvent(0)]);
        const agendaPosition = vi.fn<PlayerData['agendaPosition']>(async () => samplePosition);
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withAgendaRule(), agendaEvents, agendaPosition }), fakeDeps());
        await player.start();
        expect(agendaEvents).toHaveBeenCalledWith([2], expect.any(Date), expect.any(Date), 'Europe/Berlin', { sheets: false, stillAt: expect.any(Date), onDenied: expect.any(Function) });
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 1.5);
        expect(agendaPosition).toHaveBeenCalledWith(1);
        expect(player.state.agenda?.positions[1]).toEqual(samplePosition);
        player.stop();
    });

    it('keeps a set position when the next reading is unset – a reset – but takes a missing right over (Plan.md 118)', async () => {
        const unset: LivePosition = { index: 0, set: false, switchMs: null, addSeconds: 0, offsetMs: 0 };
        const agendaPosition = vi.fn<PlayerData['agendaPosition']>().mockResolvedValueOnce(samplePosition).mockResolvedValue(unset);
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withAgendaRule(), agendaEvents: async () => [agendaEvent(0)], agendaPosition }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 3);
        expect(agendaPosition.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(player.state.agenda?.positions[1]).toEqual(samplePosition);
        player.stop();

        const lost = vi.fn<PlayerData['agendaPosition']>().mockResolvedValueOnce(samplePosition).mockResolvedValue(null);
        const denied = createPlayer('demo', fakeData({ loadScreen: async () => withAgendaRule(), agendaEvents: async () => [agendaEvent(0)], agendaPosition: lost }), fakeDeps());
        await denied.start();
        await vi.advanceTimersByTimeAsync(INTERVALS.agendaMs * 3);
        expect(denied.state.agenda?.positions[1]).toBeNull();
        denied.stop();
    });

    /** A `people` block on the first slide; the settings name the group "Infoscreen-People" or not, and the block a group of its own or not (Plan.md 112). */
    const withPeople = (peopleGroupId?: number, extra: { sourceGroupId?: number; peopleGroupIds?: number[]; personFieldKeys?: string[]; chosen?: string[] } = {}): LoadedScreen => {
        const base = loaded();
        const [first, ...rest] = base.slides;
        const block: Block = {
            id: 'personen',
            type: 'people',
            x: 0,
            y: 0,
            width: 1400,
            height: 700,
            roleIds: [],
            fieldKeys: [],
            sort: 'last-name',
            showImage: true,
            layout: 'card',
            columns: 3,
            rows: 2,
            ...(extra.sourceGroupId === undefined ? {} : { sourceGroupId: extra.sourceGroupId }),
            ...(extra.chosen ? { personFieldKeys: extra.chosen } : {}),
            style: { fontFamily: 'sans', fontSize: 44, fontWeight: 400, color: '#fff', align: 'left' },
        };
        return { ...base, peopleGroupId, peopleGroupIds: extra.peopleGroupIds, peopleDeviceIds: [22, 23], personFieldKeys: extra.personFieldKeys, slides: first ? [{ ...first, blocks: [...first.blocks, block] }, ...rest] : base.slides };
    };

    it('reads the people group the settings name for the people blocks, and keeps it for offline use (Plan.md 112)', async () => {
        const people = vi.fn<PlayerData['people']>(async (groupId) => ({ groupId, denied: false, people: [], roles: [], fields: [] }));
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(40), people }), deps);
        await player.start();
        expect(people).toHaveBeenCalledWith(40, [22, 23], true, []);
        expect(player.state.people).toMatchObject([{ groupId: 40, standard: true, denied: false }]);
        expect(deps.saved[0]?.people).toMatchObject([{ groupId: 40 }]);
        player.stop();
    });

    it('reads the group a block names when it is released, and reads nothing for one that is not (Plan.md 112, Stück 2a)', async () => {
        const people = vi.fn<PlayerData['people']>(async (groupId) => ({ groupId, denied: false, people: [], roles: [], fields: [] }));
        const released = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(40, { sourceGroupId: 51, peopleGroupIds: [51] }), people }), fakeDeps());
        await released.start();
        expect(people.mock.calls.map((c) => c[0])).toEqual([51]);
        expect(released.state.people).toMatchObject([{ groupId: 51, denied: false }]);
        released.stop();
        people.mockClear();
        const notReleased = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(40, { sourceGroupId: 51 }), people }), fakeDeps());
        await notReleased.start();
        expect(people).not.toHaveBeenCalled();
        expect(notReleased.state.people).toMatchObject([{ groupId: 51, unreleased: true, denied: true, people: [] }]);
        notReleased.stop();
    });

    it('passes only the person fields that are both chosen by a block and released (schema 1.54)', async () => {
        const people = vi.fn<PlayerData['people']>(async (groupId) => ({ groupId, denied: false, people: [], roles: [], fields: [] }));
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(40, { chosen: ['email', 'city'], personFieldKeys: ['city', 'zip'] }), people }), fakeDeps());
        await player.start();
        expect(people).toHaveBeenCalledWith(40, [22, 23], true, ['city']);
        player.stop();
        people.mockClear();
        const none = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(40, { chosen: ['email'] }), people }), fakeDeps());
        await none.start();
        expect(people).toHaveBeenCalledWith(40, [22, 23], true, []);
        none.stop();
    });

    it('knows no group where none is set up (an empty list), and asks for nobody without a people block (undefined)', async () => {
        const people = vi.fn<PlayerData['people']>();
        const without = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(), people }), fakeDeps());
        await without.start();
        expect(without.state.people).toEqual([]);
        without.stop();
        const noBlock = createPlayer('demo', fakeData({ people }), fakeDeps());
        await noBlock.start();
        expect(noBlock.state.people).toBeUndefined();
        expect(people).not.toHaveBeenCalled();
        noBlock.stop();
    });

    it('keeps the last people when they cannot be read, and lets the data cycle succeed anyway', async () => {
        const first = { groupId: 40, denied: false, people: [], roles: [], fields: [] };
        const people = vi.fn<PlayerData['people']>().mockResolvedValueOnce(first).mockRejectedValue(new Error('Network Error'));
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withPeople(40), people }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(15 * 60_000);
        expect(people.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(player.state.people).toEqual([{ ...first, standard: true }]);
        expect(player.state.phase).toBe('running');
        player.stop();
    });

    it('asks for no room without a rooms block', async () => {
        const rooms = vi.fn<PlayerData['rooms']>(async () => sampleRooms);
        const player = createPlayer('demo', fakeData({ rooms }), fakeDeps());
        await player.start();
        expect(rooms).not.toHaveBeenCalled();
        expect(player.state.rooms).toEqual([]);
        player.stop();
    });

    it('keeps the last bookings when they cannot be fetched, and lets the data cycle succeed anyway', async () => {
        const rooms = vi.fn<PlayerData['rooms']>().mockResolvedValueOnce(sampleRooms).mockRejectedValue(new Error('Network Error'));
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withRooms(), rooms }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(15 * 60_000);
        expect(rooms.mock.calls.length).toBeGreaterThanOrEqual(2);
        expect(player.state.rooms).toEqual(sampleRooms); // kept, not cleared
        expect(player.state.phase).toBe('running');
        expect(player.state.staleSince).toBeNull();
        player.stop();
    });

    it('shows the cached bookings after a restart without network, with their dates back (older states have none)', async () => {
        const cached: CachedState = {
            screen: withRooms(),
            appointments: [],
            rooms: JSON.parse(JSON.stringify(sampleRooms)),
            timeZone: 'Europe/Berlin',
            churchName: 'Gemeinde',
            savedAt: '2026-10-03T20:00:00Z',
        };
        const offline = new Error('Network Error');
        const data = fakeData({ assertSignedIn: vi.fn(async () => Promise.reject(offline)), timeZone: () => Promise.reject(offline) });
        const player = createPlayer('demo', data, fakeDeps(cached));
        await player.start();
        expect(player.state.rooms).toEqual(sampleRooms);
        expect(player.state.rooms[0]!.bookings[0]!.start).toBeInstanceOf(Date);
        player.stop();

        const old = createPlayer('demo', data, fakeDeps({ ...cached, rooms: undefined }));
        await old.start();
        expect(old.state.rooms).toEqual([]);
        old.stop();
    });

    it('asks for no homepage without a groups block', async () => {
        const groupHomepages = vi.fn<PlayerData['groupHomepages']>(async () => sampleHomepages);
        const player = createPlayer('demo', fakeData({ groupHomepages }), fakeDeps());
        await player.start();
        expect(groupHomepages).not.toHaveBeenCalled();
        expect(player.state.groupHomepages).toEqual([]);
        player.stop();
    });

    it('keeps the last groups when they cannot be fetched, and lets the data cycle succeed anyway', async () => {
        const groupHomepages = vi
            .fn<PlayerData['groupHomepages']>()
            .mockResolvedValueOnce(sampleHomepages)
            .mockRejectedValue(new Error('Network Error'));
        const player = createPlayer('demo', fakeData({ loadScreen: async () => withGroups(), groupHomepages }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(15 * 60_000);
        expect(player.state.groupHomepages).toEqual(sampleHomepages); // kept, not cleared
        expect(player.state.phase).toBe('running');
        expect(player.state.staleSince).toBeNull();
        player.stop();
    });

    it('shows the cached groups after a restart without network', async () => {
        const cached: CachedState = {
            screen: withGroups(),
            appointments: [],
            groupHomepages: sampleHomepages,
            timeZone: 'Europe/Berlin',
            churchName: 'Gemeinde',
            savedAt: '2026-10-03T20:00:00Z',
        };
        const offline = new Error('Network Error');
        const data = fakeData({ assertSignedIn: vi.fn(async () => Promise.reject(offline)), timeZone: () => Promise.reject(offline) });
        const player = createPlayer('demo', data, fakeDeps(cached));
        await player.start();
        expect(player.state.groupHomepages).toEqual(sampleHomepages);
        player.stop();
    });

    it('keeps showing the cached state when the network is gone, marked as stale', async () => {
        const cached: CachedState = {
            screen: loaded(),
            appointments: [],
            timeZone: 'Europe/Berlin',
            churchName: 'Gemeinde',
            savedAt: '2026-10-03T20:00:00Z',
        };
        const offline = new Error('Network Error');
        const player = createPlayer(
            'demo',
            fakeData({ assertSignedIn: vi.fn(async () => Promise.reject(offline)), timeZone: () => Promise.reject(offline) }),
            fakeDeps(cached),
        );
        await player.start();
        expect(player.state.phase).toBe('running');
        expect(player.state.screen?.screen.slug).toBe('demo');
        expect(player.state.staleSince).not.toBeNull();
        player.stop();
    });

    it('shows an error instead of an empty screen when nobody is signed in (G20)', async () => {
        const player = createPlayer(
            'demo',
            fakeData({ assertSignedIn: () => Promise.reject(new NotAuthenticatedError()) }),
            fakeDeps(),
        );
        await player.start();
        expect(player.state.phase).toBe('error');
        expect(player.state.error).toContain('angemeldet');
        expect(player.state.error).toContain('Einstellungen');
        player.stop();
    });

    it('refuses to run under someone else than the device account, even with a cached state', async () => {
        const cached: CachedState = {
            screen: loaded(),
            appointments: [],
            timeZone: 'Europe/Berlin',
            churchName: 'Gemeinde',
            savedAt: '2026-10-03T20:00:00Z',
        };
        const player = createPlayer(
            'demo',
            fakeData({ assertSignedIn: () => Promise.reject(new WrongPersonError(5, 22)) }),
            fakeDeps(cached),
        );
        await player.start();
        expect(player.state.phase).toBe('error');
        expect(player.state.error).toContain('Person 22');
        player.stop();
    });

    it('shows content again once the device account is signed in', async () => {
        const assertSignedIn = vi
            .fn<PlayerData['assertSignedIn']>()
            .mockRejectedValueOnce(new WrongPersonError(5, 22))
            .mockResolvedValue(undefined);
        const player = createPlayer('demo', fakeData({ assertSignedIn }), fakeDeps());
        await player.start();
        expect(player.state.phase).toBe('error');
        await vi.advanceTimersByTimeAsync(30_000);
        expect(player.state.phase).toBe('running');
        expect(player.state.error).toBeNull();
        player.stop();
    });

    it('checks the sign-in for the data cycle too, not only every two minutes (way B)', async () => {
        vi.setSystemTime(NOW);
        const start = Date.now();
        // Succeeds at first (as the config cycle finds it during `start`), then fails well before the
        // data cycle is due – a config cycle in between may catch it too, that does not matter here.
        const assertSignedIn = vi.fn(async () => {
            if (Date.now() - start >= INTERVALS.dataMs / 2) throw new WrongPersonError(5, 22);
        });
        const appointments = vi.fn(async () => []);
        const player = createPlayer('demo', fakeData({ assertSignedIn, appointments }), fakeDeps());
        await player.start();
        expect(player.state.phase).toBe('running');
        const callsBefore = appointments.mock.calls.length;

        await vi.advanceTimersByTimeAsync(INTERVALS.dataMs * 1.3);
        expect(player.state.phase).toBe('error');
        expect(player.state.error).toContain('Person 22');
        expect(appointments.mock.calls.length).toBe(callsBefore); // the failed data cycle fetched nothing
        player.stop();
    });

    // These run 40 to 90 minutes of the player's time with every cycle (data, clicks, position …); on a loaded machine that took longer than the
    // default 5 s and failed now and then (2026-11-26) – so they get more time, the fake clock stays exact.
    describe('after half an hour of nothing but errors', { timeout: 30_000 }, () => {
        const offline = () => Promise.reject(new Error('Network Error'));
        /** A clock that moves with the fake timers. */
        function movingDeps(canReload: boolean) {
            vi.setSystemTime(NOW);
            return { ...fakeDeps(), now: () => new Date(), canReload: vi.fn(async () => canReload) };
        }

        it('reloads when the page itself would load', async () => {
            const deps = movingDeps(true);
            const player = createPlayer('demo', fakeData({ loadScreen: offline }), deps);
            await player.start();
            await vi.advanceTimersByTimeAsync(29 * 60_000);
            expect(deps.reload).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(40 * 60_000);
            expect(deps.reload).toHaveBeenCalled();
            player.stop();
        });

        it('keeps the old content instead of reloading into a network outage (G10)', async () => {
            const deps = movingDeps(false);
            const player = createPlayer('demo', fakeData({ loadScreen: offline }), deps);
            await player.start();
            await vi.advanceTimersByTimeAsync(90 * 60_000);
            expect(deps.canReload).toHaveBeenCalled();
            expect(deps.reload).not.toHaveBeenCalled();
            player.stop();
        });

        it('starts counting anew after a success', async () => {
            const deps = movingDeps(true);
            let calls = 0;
            // Fails, except for one success after about twenty minutes.
            const loadScreen = vi.fn(async () => {
                calls++;
                if (calls === 6) return loaded();
                throw new Error('Network Error');
            });
            const player = createPlayer('demo', fakeData({ loadScreen }), deps);
            await player.start();
            await vi.advanceTimersByTimeAsync(40 * 60_000);
            expect(calls).toBeGreaterThan(6);
            expect(deps.reload).not.toHaveBeenCalled();
            player.stop();
        });
    });

    describe('the nightly reload (docs/Ausfall.md)', () => {
        it('waits an hour while the page would not load, then reloads', async () => {
            vi.setSystemTime(NOW);
            let loads = false;
            const deps = { ...fakeDeps(), now: () => new Date(), canReload: vi.fn(async () => loads) };
            const player = createPlayer('demo', fakeData(), deps);
            await player.start();
            await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
            expect(deps.canReload).toHaveBeenCalled();
            expect(deps.reload).not.toHaveBeenCalled();
            loads = true;
            await vi.advanceTimersByTimeAsync(INTERVALS.nightlyRetryMs);
            expect(deps.reload).toHaveBeenCalledTimes(1);
            player.stop();
        // A day of one-second cycles (the choice of the musicians) takes a while to simulate.
        }, 30_000);
    });

    describe('a newer version (Plan.md 117)', () => {
        it('reloads at once on a screen without a service, and only into a page that loads', async () => {
            let loads = false;
            const deps = { ...fakeDeps(), canReload: vi.fn(async () => loads) };
            const player = createPlayer('demo', fakeData(), deps);
            await player.start();
            player.newVersion();
            await vi.advanceTimersByTimeAsync(0);
            expect(deps.reload).not.toHaveBeenCalled();
            loads = true;
            await vi.advanceTimersByTimeAsync(INTERVALS.updateRetryMs);
            expect(deps.reload).toHaveBeenCalledTimes(1);
            player.stop();
        });

        it('waits until an hour after the service of a shown agenda block', async () => {
            vi.setSystemTime(NOW);
            const deps = { ...fakeDeps(), now: () => new Date() };
            // The service ran from half an hour ago to half an hour from now.
            const player = createPlayer('demo', fakeData({ loadScreen: async () => withAgenda(), agendaEvents: async () => [agendaEvent(-30 * 60_000)], serverDate: async () => new Date().toUTCString() }), deps);
            await player.start();
            player.newVersion();
            player.newVersion();
            await vi.advanceTimersByTimeAsync(85 * 60_000);
            expect(deps.reload).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(10 * 60_000);
            expect(deps.reload).toHaveBeenCalledTimes(1);
            player.stop();
        }, 30_000);
    });

    it('names an unknown slug', async () => {
        const player = createPlayer(
            'foyer',
            fakeData({ loadScreen: () => Promise.reject(new ScreenNotFoundError('foyer')) }),
            fakeDeps(),
        );
        await player.start();
        expect(player.state.error).toContain('foyer');
        player.stop();
    });

    it('reloads itself for data from a newer schema', async () => {
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ loadScreen: () => Promise.reject(new SchemaTooNewError(2)) }), deps);
        await player.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(deps.reload).toHaveBeenCalledTimes(1);
        expect(deps.newerDataReload.set).toHaveBeenCalledWith(NOW.getTime());
        player.stop();
    });

    it('does not reload again for a newer schema within ten minutes – a stale copy would loop (docs/Ausfall.md)', async () => {
        const deps = fakeDeps({
            screen: loaded(1),
            appointments: [],
            timeZone: 'Europe/Berlin',
            churchName: 'Gemeinde',
            savedAt: NOW.toISOString(),
        });
        vi.mocked(deps.newerDataReload.get).mockReturnValue(NOW.getTime() - 5 * 60_000);
        const player = createPlayer('demo', fakeData({ loadScreen: () => Promise.reject(new SchemaTooNewError(2)) }), deps);
        await player.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(deps.reload).not.toHaveBeenCalled();
        expect(player.state.phase).toBe('running'); // the old content stays
        player.stop();
    });

    it('does not reload for a newer schema into a page that would not load', async () => {
        const deps = { ...fakeDeps(), canReload: vi.fn(async () => false) };
        const player = createPlayer('demo', fakeData({ loadScreen: () => Promise.reject(new SchemaTooNewError(2)) }), deps);
        await player.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(deps.reload).not.toHaveBeenCalled();
        player.stop();
    });

    it('picks up a new revision on the next configuration refresh', async () => {
        let revision = 1;
        const data = fakeData({ loadScreen: vi.fn(async () => loaded(revision)) });
        const player = createPlayer('demo', data, fakeDeps());
        await player.start();
        revision = 2;
        await vi.advanceTimersByTimeAsync(3 * 60_000);
        expect(player.state.screen?.screen.revision).toBe(2);
        player.stop();
    });

    it('backs off after errors instead of hammering the instance', async () => {
        const loadScreen = vi.fn(() => Promise.reject(new Error('503')));
        const player = createPlayer('demo', fakeData({ loadScreen }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(10 * 60_000);
        // 30 s, 60 s, 120 s, 240 s … – five attempts in ten minutes, not twenty.
        expect(loadScreen.mock.calls.length).toBeLessThanOrEqual(6);
        player.stop();
    });

    it('waits at least 60 s after a 429, not the usual 30 s (G16)', async () => {
        const rateLimited = Object.assign(new Error('429'), { response: { status: 429, headers: {} } });
        const loadScreen = vi.fn().mockRejectedValueOnce(rateLimited).mockResolvedValue(loaded());
        const player = createPlayer('demo', fakeData({ loadScreen }), fakeDeps());
        await player.start();
        expect(loadScreen.mock.calls.length).toBe(1);
        await vi.advanceTimersByTimeAsync(59_000);
        expect(loadScreen.mock.calls.length).toBe(1); // not yet – the usual 30 s backoff would have retried already
        await vi.advanceTimersByTimeAsync(2_000);
        expect(loadScreen.mock.calls.length).toBe(2);
        player.stop();
    });

    it('keeps the younger of two data refreshes that overtake each other (Plan.md 149)', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        let revision = 1;
        const slow = deferred<string>();
        const churchName = vi.fn(async () => 'Anfang');
        const player = createPlayer('demo', fakeData({ churchName, loadScreen: vi.fn(async () => loaded(revision)) }), fakeDeps());
        await player.start();
        // The regular refresh hangs …
        churchName.mockImplementationOnce(() => slow.promise);
        churchName.mockImplementation(async () => 'neu');
        await vi.advanceTimersByTimeAsync(INTERVALS.dataMs);
        // … while a new revision brings its own data.
        revision = 2;
        await vi.advanceTimersByTimeAsync(INTERVALS.configMs * 1.5);
        expect(player.state.churchName).toBe('neu');
        slow.resolve('alt');
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.churchName).toBe('neu');
        player.stop();
    });

    it('does not hide a fatal error behind a data refresh that ends after it (Plan.md 149)', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        const slow = deferred<string>();
        const churchName = vi.fn(async () => 'Anfang');
        const assertSignedIn = vi.fn(async () => {});
        const player = createPlayer('demo', fakeData({ churchName, assertSignedIn }), fakeDeps());
        await player.start();
        churchName.mockImplementationOnce(() => slow.promise);
        await vi.advanceTimersByTimeAsync(INTERVALS.dataMs);
        assertSignedIn.mockRejectedValue(new NotAuthenticatedError());
        await vi.advanceTimersByTimeAsync(INTERVALS.configMs * 1.5);
        expect(player.state.phase).toBe('error');
        slow.resolve('alt');
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.phase).toBe('error');
        player.stop();
    });

    it('treats a device clock far from the server time as unconfirmed', async () => {
        const player = createPlayer(
            'demo',
            fakeData({ serverDate: async () => 'Sun, 01 Oct 2026 00:00:00 GMT' }),
            fakeDeps(),
        );
        await player.start();
        expect(player.state.clockConfirmed).toBe(false);
        player.stop();
    });

    it('looks again right away when told that something was saved', async () => {
        let revision = 1;
        const loadScreen = vi.fn(async () => loaded(revision));
        const player = createPlayer('demo', fakeData({ loadScreen }), fakeDeps());
        await player.start();
        revision = 2;
        player.refreshNow();
        await vi.advanceTimersByTimeAsync(10);
        expect(player.state.screen?.screen.revision).toBe(2);
        // Still one refresh chain, not two: within the next interval only one more load.
        const calls = loadScreen.mock.calls.length;
        await vi.advanceTimersByTimeAsync(2.5 * 60_000);
        expect(loadScreen.mock.calls.length).toBe(calls + 1);
        player.stop();
    });
});

describe('the sign of life (Plan.md 59)', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    describe('override by the musicians (Plan.md 125 B)', () => {
        const releasedScreen = (): LoadedScreen => {
            const base = loaded();
            const probe = { ...base.playlists[0]!, id: 'probe', name: 'Probe' };
            return { ...base, playlists: [...base.playlists, probe], rehearsalScreenIds: [base.screen.id], rehearsalPlaylistIds: ['probe'] };
        };
        const choice = () => ({
            kind: 'override' as const,
            screenId: 'demo-screen',
            playlistId: 'probe',
            at: new Date(NOW.getTime() - 60_000).toISOString(),
            until: new Date(NOW.getTime() + 3_600_000).toISOString(),
        });

        it('reads it in the quick check for a released screen and reports the rehearsal presentation', async () => {
            vi.spyOn(Math, 'random').mockReturnValue(0.5);
            const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
            const override = vi.fn<PlayerData['override']>(async () => choice());
            const player = createPlayer('demo', fakeData({ reportAlive, override, loadScreen: vi.fn(async () => releasedScreen()) }), fakeDeps());
            await player.start();
            expect(reportAlive.mock.calls[0]![0].playlistId).toBe('demo-playlist');
            await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
            expect(override).toHaveBeenCalledWith('demo-screen');
            expect(player.state.override?.playlistId).toBe('probe');
            await vi.advanceTimersByTimeAsync(5_000);
            expect(reportAlive.mock.calls.at(-1)![0].playlistId).toBe('probe');
            player.stop();
        });

        it('never asks for a screen that is not released', async () => {
            const override = vi.fn<PlayerData['override']>(async () => choice());
            const player = createPlayer('demo', fakeData({ override }), fakeDeps());
            await player.start();
            await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 3);
            expect(override).not.toHaveBeenCalled();
            expect(player.state.override).toBeNull();
            player.stop();
        });

        it('holds a newer version back until the rehearsal is over (Plan.md 117)', async () => {
            vi.setSystemTime(NOW);
            const deps = { ...fakeDeps(), now: () => new Date() };
            const player = createPlayer('demo', fakeData({ override: async () => choice(), loadScreen: async () => releasedScreen(), serverDate: async () => new Date().toUTCString() }), deps);
            await player.start();
            await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
            player.newVersion();
            await vi.advanceTimersByTimeAsync(30 * 60_000);
            expect(deps.reload).not.toHaveBeenCalled();
            // The choice runs until an hour after NOW.
            await vi.advanceTimersByTimeAsync(35 * 60_000);
            expect(deps.reload).toHaveBeenCalledTimes(1);
            player.stop();
        }, 30_000);
    });

    const forbidden = () => Object.assign(new Error('Request failed with status code 403'), { response: { status: 403 } });

    it('reports once the configuration is loaded, then every five minutes', async () => {
        // No jitter: three short beats of 0.8 × five minutes would fit into the 2.6 × window below.
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive }), fakeDeps());
        await player.start();
        expect(reportAlive).toHaveBeenCalledTimes(1);
        const doc = reportAlive.mock.calls[0]![0];
        expect(doc).toMatchObject({ kind: 'heartbeat', screen: 'demo', playlistId: 'demo-playlist', clockConfirmed: true });
        expect(doc.version).toBe(__APP_VERSION__);

        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs * 1.3);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs * 1.3);
        expect(reportAlive).toHaveBeenCalledTimes(3);
        player.stop();
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs * 3);
        expect(reportAlive).toHaveBeenCalledTimes(3);
    });

    it('reports how far a wrong clock is off, and at once when it is right again (Plan.md 149)', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        const deps = fakeDeps();
        let off = 3 * 3_600_000;
        const serverDate = async () => new Date(deps.now().getTime() + off).toUTCString();
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, serverDate }), deps);
        await player.start();
        const wrong = reportAlive.mock.calls.at(-1)![0];
        expect(wrong.clockConfirmed).toBe(false);
        expect(Math.round(wrong.clockSkewMs! / 3_600_000)).toBe(3);
        off = 0;
        await vi.advanceTimersByTimeAsync(INTERVALS.dataMs + 1_000);
        const right = reportAlive.mock.calls.at(-1)![0];
        expect(right.clockConfirmed).toBe(true);
        expect(right).not.toHaveProperty('clockSkewMs');
        player.stop();
    });

    it('knows the time of ChurchTools for what ends at a set time, and measures again once the clock was set (Plan.md 161)', async () => {
        const deps = fakeDeps();
        // The device is three hours ahead: by its own clock the alert would be over.
        let off = -3 * 3_600_000;
        const serverDate = async () => new Date(deps.now().getTime() + off).toUTCString();
        const until = new Date(NOW.getTime() - 2 * 3_600_000).toISOString().slice(0, 16);
        const alert = { title: 'Fällt aus', look: 'urgent', until, screenIds: ['demo'], revision: 1, updatedBy: 'Anna', updatedAt: '2026-09-27T07:00:00Z' } as unknown as AlertDoc;
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, serverDate, timeZone: async () => 'UTC', loadScreen: async () => ({ ...loaded(), alert }) }), deps);
        await player.start();
        expect(reportAlive.mock.calls.at(-1)![0].alertAt).toBe(alert.updatedAt);
        off = 0;
        player.measureClock();
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.clockConfirmed).toBe(true);
        expect(Math.abs(player.state.clockSkewMs)).toBeLessThan(1000);
        player.stop();
    });

    it('knows the time of ChurchTools although the appointments cannot be read (Plan.md 161)', async () => {
        const deps = fakeDeps();
        const serverDate = async () => new Date(deps.now().getTime() - 3 * 3_600_000).toUTCString();
        const player = createPlayer('demo', fakeData({ serverDate, appointments: async () => Promise.reject(new Error('nein')) }), deps);
        await player.start();
        expect(player.state.clockSkewMs).toBeLessThan(-2 * 3_600_000);
        player.stop();
    });

    it('does not bring back the old deviation once the clock was set: not from a refresh under way, nor while ChurchTools is silent (Plan.md 161)', async () => {
        const deps = fakeDeps();
        let wall = NOW.getTime() + 3 * 3_600_000;
        deps.now = () => new Date(wall);
        let silent = false;
        const serverDate = async () => (silent ? Promise.reject(new Error('weg')) : NOW.toUTCString());
        const slow = deferred<[]>();
        let wait = false;
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, serverDate, appointments: () => (wait ? slow.promise : Promise.resolve([])) }), deps);
        await player.start();
        expect(player.state.clockSkewMs).toBeLessThan(-2 * 3_600_000);

        // A refresh has measured and waits for the appointments; then NTP sets the clock, and the first question fails.
        wait = true;
        await vi.advanceTimersByTimeAsync(INTERVALS.dataMs + 1_000);
        wall = NOW.getTime();
        silent = true;
        player.measureClock();
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.clockSkewMs).toBe(0);
        slow.resolve([]);
        await vi.advanceTimersByTimeAsync(0);
        expect(player.state.clockSkewMs).toBe(0);

        // It asks again by itself, and the tile hears at once that the clock is right.
        silent = false;
        const before = reportAlive.mock.calls.length;
        await vi.advanceTimersByTimeAsync(INTERVALS.clockRetryMs);
        expect(player.state.clockConfirmed).toBe(true);
        expect(reportAlive.mock.calls.length).toBeGreaterThan(before);
        expect(reportAlive.mock.calls.at(-1)![0].clockConfirmed).toBe(true);
        player.stop();
    });

    it('reports a wrong clock at once after a start from the offline copy, too (Plan.md 149)', async () => {
        const deps = fakeDeps({ screen: loaded(), appointments: [], timeZone: 'Europe/Berlin', churchName: '', churchLogo: null, savedAt: NOW.toISOString() });
        const serverDate = async () => new Date(deps.now().getTime() + 3 * 3_600_000).toUTCString();
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, serverDate }), deps);
        await player.start();
        expect(reportAlive.mock.calls[0]![0]).not.toHaveProperty('clockSkewMs');
        expect(reportAlive.mock.calls.at(-1)![0].clockSkewMs).toBeGreaterThan(3_600_000);
        player.stop();
    });

    it('reports what it may read of the events, and names the next one although an agenda cannot be read (Plan.md 156)', async () => {
        const event = { calendarId: 2, startMs: NOW.getTime() + 86_400_000, endMs: NOW.getTime() + 90_000_000, title: '' };
        const today = { eventId: 1, calendarId: 2, startMs: NOW.getTime(), endMs: NOW.getTime() + 3_600_000, items: [] };
        const failing = (status?: number) => async () => Promise.reject(Object.assign(new Error('nein'), status ? { response: { status } } : {}));
        const report = async (overrides: Partial<PlayerData>) => {
            const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
            const deps = fakeDeps();
            const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: async () => withAgenda(), upcomingEvents: async () => [event], ...overrides }), deps);
            await player.start();
            await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs * 1.5);
            player.stop();
            return { agenda: reportAlive.mock.calls.at(-1)![0].agenda, feed: player.state.agenda, saved: deps.saved.at(-1)! };
        };
        const seen = { calendars: [{ id: 2, events: 1 }] };
        expect((await report({})).agenda).toEqual(seen);
        expect((await report({ upcomingEvents: async () => [] })).agenda).toEqual({ calendars: [{ id: 2, events: 0 }] });
        expect((await report({ agendaEvents: failing(403), upcomingEvents: failing(403) })).agenda).toEqual({ calendars: [], denied: 'events' });
        // The points of an agenda refused, or its live position (331).
        expect((await report({ agendaEvents: async (_ids, _from, _to, _zone, options) => (options?.onDenied?.(), []) })).agenda).toEqual({ ...seen, denied: 'agendas' });
        expect((await report({ agendaEvents: async () => [today], agendaPosition: async () => null })).agenda).toEqual({ ...seen, denied: 'agendas' });
        // One agenda fails for another reason: no word about rights, and the block has something to show – also from the offline copy.
        const partly = await report({ agendaEvents: failing() });
        expect(partly.agenda).toEqual(seen);
        expect(partly.feed).toMatchObject({ events: [], upcoming: [event] });
        const offline = createPlayer('demo', fakeData({ loadScreen: failing(), agendaEvents: failing(), upcomingEvents: failing() }), fakeDeps(partly.saved));
        await offline.start();
        expect(offline.state.agenda?.upcoming).toEqual([event]);
        offline.stop();
        expect((await report({ loadScreen: async () => loaded() })).agenda).toBeUndefined();
    });

    it('reports the failing blocks (Plan.md 149)', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive }), fakeDeps());
        await player.start();
        expect(reportAlive.mock.calls[0]![0]).not.toHaveProperty('faults');
        player.faults.add({ id: 's', name: 'Sonntag' }, { id: 'b', type: 'clock' }, new Error('kaputt'));
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs);
        expect(reportAlive.mock.calls.at(-1)![0].faults).toEqual([{ slide: 'Sonntag', block: 'clock' }]);
        player.faults.begin('s');
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs);
        expect(reportAlive.mock.calls.at(-1)![0]).not.toHaveProperty('faults');
        player.stop();
    });

    it('reports the state of the loaded playlist as contentAt – the latest of playlist and slides, no more', async () => {
        const base = loaded();
        const slideId = base.playlists[0]!.slideIds[0]!;
        const withTimes: LoadedScreen = {
            ...base,
            playlists: base.playlists.map((p) => ({ ...p, updatedAt: '2026-10-01T10:00:00.000Z' })),
            slides: base.slides.map((sl) => (sl.id === slideId ? { ...sl, updatedAt: '2026-10-02T09:00:00.000Z' } : sl)),
        };
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => withTimes) }), fakeDeps());
        await player.start();
        expect(reportAlive.mock.calls[0]![0].contentAt).toBe('2026-10-02T09:00:00.000Z');
        player.stop();
    });

    it('leaves contentAt out without a time', async () => {
        const base = loaded();
        const bare: LoadedScreen = {
            ...base,
            playlists: base.playlists.map((p) => ({ ...p, updatedAt: undefined })),
            slides: base.slides.map((sl) => ({ ...sl, updatedAt: undefined })),
        };
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => bare) }), fakeDeps());
        await player.start();
        expect(reportAlive.mock.calls[0]![0]).not.toHaveProperty('contentAt');
        player.stop();
    });

    it('reports at once after a new state was taken over, and keeps the rhythm', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        let revision = 1;
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => loaded(revision)) }), fakeDeps());
        await player.start();
        expect(reportAlive).toHaveBeenCalledTimes(1);
        // An unchanged refresh sends nothing extra.
        await vi.advanceTimersByTimeAsync(INTERVALS.configMs);
        expect(reportAlive).toHaveBeenCalledTimes(1);
        revision = 2;
        await vi.advanceTimersByTimeAsync(INTERVALS.configMs);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        // The beat started anew with the extra one: not two beats within one interval.
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs * 0.9);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs * 0.2);
        expect(reportAlive).toHaveBeenCalledTimes(3);
        player.stop();
    });

    it('does not break the display when the extra sign fails', async () => {
        let revision = 1;
        const reportAlive = vi.fn<PlayerData['reportAlive']>().mockResolvedValueOnce().mockRejectedValue(new Error('Network Error'));
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => loaded(revision)) }), fakeDeps());
        await player.start();
        revision = 2;
        await vi.advanceTimersByTimeAsync(3 * 60_000);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        expect(player.state.screen?.screen.revision).toBe(2);
        expect(player.state.error).toBeNull();
        player.stop();
    });

    it('stamps the time of ChurchTools: device clock plus the skew', async () => {
        const server = new Date(NOW.getTime() + 90_000); // the device runs 90 s behind
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, serverDate: async () => server.toUTCString() }), fakeDeps());
        await player.start();
        expect(reportAlive.mock.calls[0]![0].at).toBe(server.toISOString());
        player.stop();
    });

    it('changes nothing on the display when it fails, and does not reload', async () => {
        const reportAlive = vi.fn<PlayerData['reportAlive']>().mockRejectedValue(new Error('Network Error'));
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ reportAlive }), deps);
        await player.start();
        await vi.advanceTimersByTimeAsync(2 * 60 * 60_000);
        expect(reportAlive.mock.calls.length).toBeGreaterThan(2);
        expect(player.state.phase).toBe('running');
        expect(player.state.error).toBeNull();
        expect(player.state.staleSince).toBeNull();
        expect(deps.reload).not.toHaveBeenCalled();
        expect(vi.mocked(deps.canReload)).not.toHaveBeenCalled();
        player.stop();
    });

    it('waits half an hour after a 403, and goes on with the normal beat after other errors', async () => {
        const reportAlive = vi.fn<PlayerData['reportAlive']>().mockRejectedValueOnce(forbidden()).mockResolvedValue();
        const player = createPlayer('demo', fakeData({ reportAlive }), fakeDeps());
        await player.start();
        expect(reportAlive).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(29 * 60_000);
        expect(reportAlive).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(2 * 60_000);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        player.stop();
    });
});

describe('a screen whose calendar data fails', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('is shown anyway, marked as stale – not left on "Lade …" (seen on the test instance)', async () => {
        const forbidden = Object.assign(new Error('Request failed with status code 403'), { response: { status: 403 } });
        const player = createPlayer('demo', fakeData({ appointments: () => Promise.reject(forbidden) }), fakeDeps());
        await player.start();
        expect(player.state.phase).toBe('running');
        expect(player.state.screen).not.toBeNull();
        expect(player.state.staleSince).not.toBeNull();
        player.stop();
    });
});

describe('createCanReload (Plan.md, 37; G10)', () => {
    afterEach(() => vi.unstubAllGlobals());

    const playerPage = `<script type="module" src="${import.meta.env.BASE_URL}assets/index-abc123.js"></script>`;

    it('is true when the network answers the player page itself', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(playerPage, { status: 200 })));
        await expect(createCanReload(async () => false)()).resolves.toBe(true);
    });

    it('is false when the network answers with a maintenance page instead (docs/Ausfall.md)', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('<h1>Wartungsarbeiten</h1>', { status: 200 })));
        await expect(createCanReload(async () => false)()).resolves.toBe(false);
    });

    it('is false when the network answers with a server error', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(playerPage, { status: 503 })));
        await expect(createCanReload(async () => false)()).resolves.toBe(false);
    });

    it('is false when the network fails and no service worker answers', async () => {
        vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
        // No injected `hasPage`: the real one sees no `navigator.serviceWorker` in jsdom, i.e. no controller.
        await expect(createCanReload()()).resolves.toBe(false);
    });

    it('is true without asking the network when the worker has the page cached', async () => {
        const fetch = vi.fn(() => Promise.reject(new Error('offline')));
        vi.stubGlobal('fetch', fetch);
        const hasPage = vi.fn(async () => true);
        await expect(createCanReload(hasPage)()).resolves.toBe(true);
        expect(hasPage).toHaveBeenCalledWith(window.location.href);
        expect(fetch).not.toHaveBeenCalled();
    });

    it('is false when the worker never answers within the time limit', async () => {
        vi.useFakeTimers();
        const port2 = { postMessage: vi.fn() };
        const controller = {
            postMessage: vi.fn((_message: unknown, transfer: [{ onmessage: unknown }]) => {
                // never calls transfer[0].onmessage – the worker stays silent
                void transfer;
            }),
        };
        vi.stubGlobal('MessageChannel', function (this: { port1: unknown; port2: unknown }) {
            this.port1 = {};
            this.port2 = port2;
        });
        vi.stubGlobal('navigator', { ...navigator, serviceWorker: { controller } });
        const result = askServiceWorkerHasPage('https://example.com/player', 1000);
        await vi.advanceTimersByTimeAsync(1000);
        await expect(result).resolves.toBe(false);
        vi.useRealTimers();
    });
});

describe('the click steering (Plan.md 124 C)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    const clickScreen = (advance: 'time' | 'time-click' | 'click' | undefined, released = true): LoadedScreen => {
        const base = loaded();
        return { ...base, playlists: base.playlists.map((p) => ({ ...p, advance })), ...(released ? { clickScreenIds: [base.screen.id] } : {}) };
    };
    const doc = (seqs: number[], over: Partial<ClickDoc> = {}): ClickDoc => ({
        kind: 'click',
        screenId: 'demo-screen',
        playlistId: 'demo-playlist',
        actions: seqs.map((seq) => ({ seq, do: 'next' as const })),
        at: new Date(NOW.getTime() - 10_000).toISOString(),
        ...over,
    });

    it('does not ask for a screen that is not released, nor for a presentation by time', async () => {
        const click = vi.fn<PlayerData['click']>(async () => doc([1]));
        const unreleased = createPlayer('demo', fakeData({ click, loadScreen: vi.fn(async () => clickScreen('click', false)) }), fakeDeps());
        await unreleased.start();
        await vi.advanceTimersByTimeAsync(10_000);
        unreleased.stop();
        const byTime = createPlayer('demo', fakeData({ click, loadScreen: vi.fn(async () => clickScreen('time')) }), fakeDeps());
        await byTime.start();
        await vi.advanceTimersByTimeAsync(10_000);
        byTime.stop();
        const unset = createPlayer('demo', fakeData({ click, loadScreen: vi.fn(async () => clickScreen(undefined)) }), fakeDeps());
        await unset.start();
        await vi.advanceTimersByTimeAsync(10_000);
        unset.stop();
        expect(click).not.toHaveBeenCalled();
        expect(unreleased.state.clicks).toBeUndefined();
    });

    it('asks every second when released and not by time, catches nothing up at first, then hands on what is new', async () => {
        let current = doc([4, 5], { by: 'Anna' });
        const click = vi.fn<PlayerData['click']>(async () => current);
        const player = createPlayer('demo', fakeData({ click, loadScreen: vi.fn(async () => clickScreen('click')) }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(3_100);
        expect(click.mock.calls.length).toBeGreaterThanOrEqual(3);
        expect(click).toHaveBeenCalledWith('demo-screen');
        // The name and time of the click value go along, for "zuletzt Anna" on the phone page (Plan.md 124 D).
        expect(player.state.clicks).toEqual({ playlistId: 'demo-playlist', seq: 5, actions: [], by: 'Anna', at: current.at });
        const first = player.state.clicks;
        await vi.advanceTimersByTimeAsync(2_000);
        expect(player.state.clicks).toBe(first);
        current = doc([4, 5, 6, 7], { by: 'Ben' });
        await vi.advanceTimersByTimeAsync(1_100);
        expect(player.state.clicks).toEqual({
            playlistId: 'demo-playlist',
            seq: 7,
            by: 'Ben',
            at: current.at,
            actions: [
                { seq: 6, do: 'next' },
                { seq: 7, do: 'next' },
            ],
        });
        player.stop();
    });

    it('also asks in the mode "by time, clicks step in"', async () => {
        const click = vi.fn<PlayerData['click']>(async () => null);
        const player = createPlayer('demo', fakeData({ click, loadScreen: vi.fn(async () => clickScreen('time-click')) }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(2_100);
        expect(click).toHaveBeenCalled();
        player.stop();
    });

    it('keeps the state on an error and waits as long as it is told to', async () => {
        let fail = false;
        const click = vi.fn<PlayerData['click']>(async () => {
            if (fail) throw Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '20' } } });
            return doc([1]);
        });
        const player = createPlayer('demo', fakeData({ click, loadScreen: vi.fn(async () => clickScreen('click')) }), fakeDeps());
        await player.start();
        await vi.advanceTimersByTimeAsync(2_100);
        const before = player.state.clicks;
        expect(before?.seq).toBe(1);
        fail = true;
        await vi.advanceTimersByTimeAsync(1_100);
        const calls = click.mock.calls.length;
        await vi.advanceTimersByTimeAsync(10_000);
        expect(click.mock.calls.length).toBeLessThanOrEqual(calls + 1);
        expect(player.state.clicks).toBe(before);
        player.stop();
    });

    describe('the position (Plan.md 124 C)', () => {
        const position = (over: Partial<Omit<PositionDoc, 'kind' | 'screenId' | 'at'>> = {}): Omit<PositionDoc, 'kind' | 'screenId' | 'at'> => ({
            playlistId: 'demo-playlist',
            advance: 'click',
            slideId: 'a',
            number: 1,
            total: 2,
            slides: [
                { id: 'a', name: 'Eins' },
                { id: 'b', name: 'Zwei' },
            ],
            seq: 0,
            ...over,
        });

        it('writes after a short while, only what changed, and one write for several changes in a row', async () => {
            const reportPosition = vi.fn<PlayerData['reportPosition']>(async () => {});
            const player = createPlayer('demo', fakeData({ reportPosition, loadScreen: vi.fn(async () => clickScreen('click')) }), fakeDeps());
            await player.start();
            player.reportPosition(position());
            expect(reportPosition).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(1);
            expect(reportPosition.mock.calls[0]![0]).toMatchObject({ kind: 'position', screenId: 'demo-screen', playlistId: 'demo-playlist', slideId: 'a', number: 1, total: 2, seq: 0 });
            expect(Date.parse(reportPosition.mock.calls[0]![0].at)).not.toBeNaN();
            // The same again – nothing.
            player.reportPosition(position());
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(1);
            // Two changes within the pause are one write.
            player.reportPosition(position({ slideId: 'b', number: 2 }));
            await vi.advanceTimersByTimeAsync(100);
            player.reportPosition(position({ slideId: 'b', number: 2, black: true, seq: 3 }));
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(2);
            expect(reportPosition.mock.calls[1]![0]).toMatchObject({ slideId: 'b', black: true, seq: 3 });
            // Back to what was written: nothing is left to write.
            player.reportPosition(position({ slideId: 'b', number: 2, black: true, seq: 3 }));
            player.reportPosition(position());
            player.reportPosition(position({ slideId: 'b', number: 2, black: true, seq: 3 }));
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(2);
            player.stop();
        });

        it('writes name and time of the last click and the source of the songsheet as they are (Plan.md 124 D)', async () => {
            const reportPosition = vi.fn<PlayerData['reportPosition']>(async () => {});
            const player = createPlayer('demo', fakeData({ reportPosition, loadScreen: vi.fn(async () => clickScreen('click')) }), fakeDeps());
            await player.start();
            player.reportPosition(position({ by: 'Anna', clickAt: '2026-11-26T10:00:00.000Z', songsheet: { source: 'agenda', eventId: 7 } }));
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition.mock.calls[0]![0]).toMatchObject({ by: 'Anna', clickAt: '2026-11-26T10:00:00.000Z', songsheet: { source: 'agenda', eventId: 7 } });
            // Another source of the songsheet is a change of its own.
            player.reportPosition(position({ by: 'Anna', clickAt: '2026-11-26T10:00:00.000Z', songsheet: { source: 'rehearsal' } }));
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(2);
            player.stop();
        });

        it('only logs a failure, and after a 403 does not ask again for a while', async () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            const forbidden = Object.assign(new Error('403'), { response: { status: 403 } });
            const reportPosition = vi.fn<PlayerData['reportPosition']>(async () => {
                throw forbidden;
            });
            // A clock that moves with the fake timers: the pause is measured on it.
            vi.setSystemTime(NOW);
            const player = createPlayer('demo', fakeData({ reportPosition, loadScreen: vi.fn(async () => clickScreen('click')) }), { ...fakeDeps(), now: () => new Date() });
            await player.start();
            player.reportPosition(position());
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(1);
            expect(player.state.error).toBeNull();
            player.reportPosition(position({ slideId: 'b', number: 2 }));
            await vi.advanceTimersByTimeAsync(10 * 60_000);
            expect(reportPosition).toHaveBeenCalledTimes(1);
            // The pause over, the newest state goes out – once.
            reportPosition.mockImplementation(async () => {});
            await vi.advanceTimersByTimeAsync(INTERVALS.aliveForbiddenMs);
            expect(reportPosition).toHaveBeenCalledTimes(2);
            expect(reportPosition.mock.calls[1]![0]).toMatchObject({ slideId: 'b' });
            player.stop();
        });

        it('reports for a screen released for the rehearsal or the clicks, not for another (Plan.md 135 B)', async () => {
            const run = async (screen: LoadedScreen): Promise<number> => {
                const reportPosition = vi.fn<PlayerData['reportPosition']>(async () => {});
                const player = createPlayer('demo', fakeData({ reportPosition, loadScreen: vi.fn(async () => screen) }), fakeDeps());
                await player.start();
                player.reportPosition(position());
                await vi.advanceTimersByTimeAsync(400);
                player.stop();
                return reportPosition.mock.calls.length;
            };
            const base = loaded();
            expect(await run(base)).toBe(0);
            expect(await run({ ...base, clickScreenIds: [base.screen.id] })).toBe(1);
            expect(await run({ ...base, rehearsalScreenIds: [base.screen.id] })).toBe(1);
            expect(await run({ ...base, rehearsalScreenIds: ['other'], clickScreenIds: ['other'] })).toBe(0);
        });

        it('by time writes presentation, mode, rehearsal and songsheet – and nothing for the slides it leaves out (Plan.md 135 B)', async () => {
            const reportPosition = vi.fn<PlayerData['reportPosition']>(async () => {});
            const base = loaded();
            const player = createPlayer('demo', fakeData({ reportPosition, loadScreen: vi.fn(async () => ({ ...base, rehearsalScreenIds: [base.screen.id] })) }), fakeDeps());
            await player.start();
            const byTime = (over: Partial<Omit<PositionDoc, 'kind' | 'screenId' | 'at'>> = {}): Omit<PositionDoc, 'kind' | 'screenId' | 'at'> => ({ playlistId: 'demo-playlist', playlistName: 'Ablauf', advance: 'time', seq: 0, ...over });
            player.reportPosition(byTime());
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(1);
            expect(reportPosition.mock.calls[0]![0]).toMatchObject({ playlistName: 'Ablauf', advance: 'time' });
            expect(reportPosition.mock.calls[0]![0].slides).toBeUndefined();
            // The same value again, as with every slide of the round: no write.
            player.reportPosition(byTime());
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(1);
            // Rehearsal, songsheet and presentation each are a write of their own.
            player.reportPosition(byTime({ rehearsal: { until: '2026-11-26T12:00:00Z', by: 'Anna' } }));
            await vi.advanceTimersByTimeAsync(400);
            player.reportPosition(byTime({ rehearsal: { until: '2026-11-26T12:00:00Z', by: 'Anna' }, songsheet: { source: 'rehearsal' } }));
            await vi.advanceTimersByTimeAsync(400);
            player.reportPosition(byTime({ playlistId: 'other', playlistName: 'Andere' }));
            await vi.advanceTimersByTimeAsync(400);
            expect(reportPosition).toHaveBeenCalledTimes(4);
            player.stop();
        });

        it('writes nothing after stop', async () => {
            const reportPosition = vi.fn<PlayerData['reportPosition']>(async () => {});
            const player = createPlayer('demo', fakeData({ reportPosition, loadScreen: vi.fn(async () => clickScreen('click')) }), fakeDeps());
            await player.start();
            player.reportPosition(position());
            player.stop();
            await vi.advanceTimersByTimeAsync(1_000);
            expect(reportPosition).not.toHaveBeenCalled();
        });
    });
});

describe('the immediate alert (Plan.md 160)', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const alert = (updatedAt: string): AlertDoc => ({ schema: { ...SCHEMA_VERSION }, kind: 'alert', id: 'alert', title: 'Fällt aus', look: 'urgent', until: '2099-01-01T00:00', screenIds: ['demo-screen'], revision: 1, updatedBy: 'Anna', updatedAt });
    const revisions = (mark: string | null) => ({ schedule: null, playlists: { 'demo-playlist': 1 }, alert: mark });

    it('is noticed by the quick check when sent, changed and ended', () => {
        const shown = { ...loaded(), alert: alert('a') };
        expect(contentChanged(loaded(), revisions(null))).toBe(false);
        expect(contentChanged(loaded(), revisions('a'))).toBe(true);
        expect(contentChanged(shown, revisions('a'))).toBe(false);
        expect(contentChanged(shown, revisions('b'))).toBe(true);
        expect(contentChanged(shown, revisions(null))).toBe(true);
    });

    it('names the alert it shows in the sign of life, and no longer once it is ended or over', async () => {
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        let stored: AlertDoc | null = alert('a');
        const deps = fakeDeps();
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => ({ ...loaded(), alert: stored })), contentRevisions: vi.fn(async () => revisions(stored?.updatedAt ?? null)) }), deps);
        await player.start();
        expect(reportAlive.mock.calls.at(-1)![0].alertAt).toBe('a');
        stored = null;
        await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
        expect(reportAlive.mock.calls.at(-1)![0]).not.toHaveProperty('alertAt');
        stored = { ...alert('b'), until: '2000-01-01T00:00' };
        await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
        expect(player.state.screen?.alert?.updatedAt).toBe('b');
        expect(reportAlive.mock.calls.at(-1)![0]).not.toHaveProperty('alertAt');
        player.stop();
    });

    it('makes up for a sign of life asked for while one is under way, once', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        let stored: AlertDoc | null = null;
        let release = () => {};
        const reportAlive = vi.fn<PlayerData['reportAlive']>(() => new Promise<void>((resolve) => (release = resolve)));
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => ({ ...loaded(), alert: stored })), contentRevisions: vi.fn(async () => revisions(stored?.updatedAt ?? null)) }), fakeDeps());
        await player.start();
        expect(reportAlive).toHaveBeenCalledTimes(1);
        for (const mark of ['a', 'b']) {
            stored = alert(mark);
            await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
        }
        expect(reportAlive).toHaveBeenCalledTimes(1);
        release();
        await vi.advanceTimersByTimeAsync(10);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        expect(reportAlive.mock.calls[1]![0].alertAt).toBe('b');
        release();
        await vi.advanceTimersByTimeAsync(1000);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        player.stop();
    });

    it('tries again soon when the word that the alert has arrived got lost, then goes on as usual', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        let stored: AlertDoc | null = null;
        const reportAlive = vi.fn<PlayerData['reportAlive']>(async () => {});
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => ({ ...loaded(), alert: stored })), contentRevisions: vi.fn(async () => revisions(stored?.updatedAt ?? null)) }), fakeDeps());
        await player.start();
        stored = alert('a');
        reportAlive.mockRejectedValueOnce(new Error('Network Error'));
        await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
        expect(reportAlive).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(31_000);
        expect(reportAlive).toHaveBeenCalledTimes(3);
        expect(reportAlive.mock.calls[2]![0].alertAt).toBe('a');
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveMs - 60_000);
        expect(reportAlive).toHaveBeenCalledTimes(3);
        player.stop();
    });

    it('does not make up for it after a refused sign of life', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        let stored: AlertDoc | null = null;
        let refuse = () => {};
        const forbidden = Object.assign(new Error('403'), { response: { status: 403 } });
        const reportAlive = vi.fn<PlayerData['reportAlive']>(() => new Promise<void>((_resolve, reject) => (refuse = () => reject(forbidden))));
        const player = createPlayer('demo', fakeData({ reportAlive, loadScreen: vi.fn(async () => ({ ...loaded(), alert: stored })), contentRevisions: vi.fn(async () => revisions(stored?.updatedAt ?? null)) }), fakeDeps());
        await player.start();
        stored = alert('a');
        await vi.advanceTimersByTimeAsync(INTERVALS.quickCheckMs * 1.5);
        refuse();
        await vi.advanceTimersByTimeAsync(INTERVALS.aliveForbiddenMs - 60_000);
        expect(reportAlive).toHaveBeenCalledTimes(1);
        player.stop();
    });

    it.each([
        ['sent', null, 'a'],
        ['ended', 'a', null],
    ])('keeps the offline copy right after it was %s, also when the calendar data fails', async (_what, before, after) => {
        const screen = (mark: string | null): LoadedScreen => ({ ...loaded(), alert: mark ? alert(mark) : null });
        const cached: CachedState = { screen: screen(before), appointments: [], timeZone: 'Europe/Berlin', churchName: 'Gemeinde', savedAt: '2026-10-03T20:00:00Z' };
        const deps = fakeDeps(cached);
        const data = fakeData({ loadScreen: vi.fn(async () => screen(after)), timeZone: vi.fn(async () => Promise.reject(new Error('Network Error'))) });
        const player = createPlayer('demo', data, deps);
        await player.start();
        await vi.advanceTimersByTimeAsync(1000);
        expect(deps.saved.at(-1)?.screen.alert?.updatedAt ?? null).toBe(after);
        player.stop();
    });
});
