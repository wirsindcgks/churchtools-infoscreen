import { describe, expect, it } from 'vitest';
import type { HeartbeatDoc } from '../model/heartbeat';
import type { ScreenRef } from '../store/screen-repository';
import { ALIVE_WINDOW_MS, aliveState, liveSaveTitle, liveScreens, liveTitle, type OwnEvents } from './alive';

const AT = '2026-10-05T12:32:00Z';
const beat = (overrides: Partial<HeartbeatDoc> = {}): HeartbeatDoc => ({
    kind: 'heartbeat',
    screen: 'foyer',
    at: AT,
    version: '0.17.0',
    playlistId: null,
    clockConfirmed: true,
    ...overrides,
});
const after = (ms: number) => new Date(Date.parse(AT) + ms);

describe('aliveState (Plan.md 59)', () => {
    it('is online within the window, with the time and version in the tooltip', () => {
        const state = aliveState(beat(), after(60_000), 'Europe/Berlin');
        expect(state.kind).toBe('online');
        expect(state.text).toBe('online');
        expect(state.title).toBe('Letztes Lebenszeichen am 5. Oktober 2026 um 14:32 · Player 0.17.0');
    });

    it('is still online exactly at the limit and offline a moment after', () => {
        expect(aliveState(beat(), after(ALIVE_WINDOW_MS), 'Europe/Berlin').kind).toBe('online');
        expect(aliveState(beat(), after(ALIVE_WINDOW_MS + 1), 'Europe/Berlin').kind).toBe('offline');
    });

    it('says since when it is offline, in the given time zone', () => {
        const late = after(2 * 60 * 60_000);
        expect(aliveState(beat(), late, 'Europe/Berlin').text).toBe('nicht online seit 05.10.2026, 14:32');
        expect(aliveState(beat(), late, 'America/New_York').text).toBe('nicht online seit 05.10.2026, 08:32');
    });

    it('counts a sign of life in the future as online', () => {
        expect(aliveState(beat(), after(-10 * 60_000), 'Europe/Berlin').kind).toBe('online');
    });

    it('is never without a sign of life or with an unreadable time', () => {
        for (const heartbeat of [undefined, beat({ at: 'kein Datum' }), beat({ at: '' })]) {
            const state = aliveState(heartbeat, after(0), 'Europe/Berlin');
            expect(state.kind).toBe('never');
            expect(state.text).toBe('noch nie abgerufen');
            expect(state.title).toContain('Noch nie gemeldet');
        }
    });

    it('leaves out the version when there is none', () => {
        expect(aliveState(beat({ version: '' }), after(0), 'Europe/Berlin').title).toBe(
            'Letztes Lebenszeichen am 5. Oktober 2026 um 14:32',
        );
    });
});

describe('aliveState – software and presentation (Plan.md 111)', () => {
    const state = (heartbeat: HeartbeatDoc, published: string | null = null, now = after(0)) =>
        aliveState(heartbeat, now, 'Europe/Berlin', published, '0.48.2');
    const CONTENT = '2026-10-05T10:00:00Z';

    it('says nothing about the installed version – only a deviation is worth a line', () => {
        expect(state(beat({ version: '0.48.2' })).software).toBeUndefined();
    });

    it('names the deviation as a hint', () => {
        expect(state(beat({ version: '0.48.1' })).software).toMatchObject({ text: 'Player 0.48.1, installiert 0.48.2', notice: true });
    });

    it('says the version is unknown when there is none', () => {
        expect(state(beat({ version: '' })).software).toMatchObject({ text: 'Player-Version unbekannt', notice: false });
    });

    it('shows the state in the time zone of the instance', () => {
        expect(state(beat({ contentAt: CONTENT })).content).toMatchObject({ text: 'Stand 05.10.2026, 12:00', notice: false });
    });

    it('says the state is unknown for an older player', () => {
        expect(state(beat()).content).toMatchObject({ text: 'Stand der Präsentation unbekannt', notice: false });
        expect(state(beat({ contentAt: 'kein Datum' })).content?.text).toBe('Stand der Präsentation unbekannt');
    });

    it('adds "veraltet" when a newer state was published long enough before the sign of life', () => {
        // Published 11:00, reported at 12:32 with the state of 10:00.
        const content = state(beat({ contentAt: CONTENT }), '2026-10-05T11:00:00Z').content;
        expect(content).toMatchObject({ text: 'Stand 05.10.2026, 12:00 · veraltet', notice: true });
    });

    it('adds nothing for a publication younger than the sign of life minus two minutes', () => {
        expect(state(beat({ contentAt: CONTENT }), '2026-10-05T12:31:00Z').content).toMatchObject({ notice: false, text: 'Stand 05.10.2026, 12:00' });
        expect(state(beat({ contentAt: CONTENT }), '2026-10-05T12:30:00Z').content?.notice).toBe(false);
        expect(state(beat({ contentAt: CONTENT }), '2026-10-05T12:29:59Z').content?.notice).toBe(true);
    });

    it('adds nothing when the player shows the published state, or none is known', () => {
        expect(state(beat({ contentAt: CONTENT }), CONTENT).content?.notice).toBe(false);
        expect(state(beat({ contentAt: CONTENT }), null).content?.notice).toBe(false);
    });

    it('marks the lines as the last report when the screen is offline', () => {
        const offline = state(beat({ contentAt: CONTENT }), null, after(ALIVE_WINDOW_MS + 1));
        expect(offline.kind).toBe('offline');
        expect(offline.software?.title).toContain('Zuletzt gemeldet');
        expect(offline.content?.title).toContain('Zuletzt gemeldet');
        expect(state(beat({ contentAt: CONTENT })).content?.title).toMatch(/^Letzte Änderung an der Präsentation oder einer Folie, wie der Fernseher sie geladen hat/);
        expect(state(beat({ contentAt: CONTENT })).content?.title).not.toContain('Zuletzt gemeldet');
    });

    it('says how far the clock of the device is off, and in which direction (Plan.md 149)', () => {
        const clock = (clockSkewMs?: number, now = after(0)) => state(beat({ clockConfirmed: false, clockSkewMs }), null, now).clock;
        expect(clock(5 * 60_000)).toMatchObject({ text: 'Uhr des Geräts geht 5 Minuten nach', notice: true });
        expect(clock(-3 * 3_600_000)?.text).toBe('Uhr des Geräts geht 3 Stunden vor');
        expect(clock(20 * 24 * 3_600_000)?.text).toBe('Uhr des Geräts geht 20 Tage nach');
        expect(clock(5 * 60_000)?.title).toContain('Standard-Präsentation');
        expect(clock(5 * 60_000, after(ALIVE_WINDOW_MS + 1))?.title).toContain('Zuletzt gemeldet');
        // An older player, or one that has not measured yet, claims nothing.
        expect(clock()).toBeUndefined();
        expect(state(beat()).clock).toBeUndefined();
    });

    it('names the blocks that fail on the screen (Plan.md 149)', () => {
        const one = state(beat({ faults: [{ slide: 'Sonntag', block: 'appointment-list' }] })).faults;
        expect(one).toMatchObject({ text: 'Fehler im Baustein „Terminliste“', notice: true });
        expect(one?.title).toContain('auf der Folie „Sonntag“');
        const two = state(beat({ faults: [{ slide: 'A', block: 'clock' }, { slide: 'B', block: 'hologram' }] })).faults;
        expect(two?.text).toBe('Fehler in 2 Bausteinen');
        expect(two?.title).toContain('„Uhr“ auf der Folie „A“, „hologram“ auf der Folie „B“');
        expect(state(beat()).faults).toBeUndefined();
    });

    it('names missing rights for the events and nothing else (Plan.md 156)', () => {
        const rights = (agenda: HeartbeatDoc['agenda'], own: OwnEvents | null = null, now = after(0)) => aliveState(beat({ agenda }), now, 'Europe/Berlin', null, '0.17.0', own).rights;
        const mine: OwnEvents = new Map([[2, { count: 4, name: 'Gottesdienste' }]]);
        const later = after(ALIVE_WINDOW_MS + 1);
        expect(rights(undefined)).toBeUndefined();
        expect(rights({ calendars: [{ id: 2, events: 3 }] }, mine)).toBeUndefined();
        expect(rights({ calendars: [{ id: 2, events: 0 }, { id: 3, events: 5 }] }, mine)).toMatchObject({ text: 'Rechte fehlen: sieht keine Events aus „Gottesdienste“', notice: true });
        // Nobody sees any, or not known what this person sees: nothing is claimed. Neither from an old report of a screen that is off.
        expect(rights({ calendars: [{ id: 2, events: 0 }] }, new Map())).toBeUndefined();
        expect(rights({ calendars: [{ id: 2, events: 0 }] })).toBeUndefined();
        expect(rights({ calendars: [{ id: 2, events: 0 }] }, mine, later)).toBeUndefined();
        expect(rights({ calendars: [], denied: 'events' })?.text).toBe('Rechte fehlen: darf keine Events lesen');
        expect(rights({ calendars: [{ id: 2, events: 3 }], denied: 'agendas' })?.text).toBe('Rechte fehlen: darf Ablaufpläne nicht lesen');
        expect(rights({ calendars: [], denied: 'events' }, null, later)?.title).toContain('Zuletzt gemeldet');
    });

    it('has no lines for a screen that never reported', () => {
        const never = aliveState(undefined, after(0), 'Europe/Berlin');
        expect(never.software).toBeUndefined();
        expect(never.content).toBeUndefined();
    });
});

describe('liveScreens (Plan.md 77)', () => {
    const left: ScreenRef = { id: 's1', slug: 'foyer-links', name: 'Foyer links' };
    const right: ScreenRef = { id: 's2', slug: 'foyer-rechts', name: 'Foyer rechts' };
    const map = (...beats: HeartbeatDoc[]) => new Map(beats.map((b) => [b.screen, b]));

    it('lists an online screen that reports this playlist, with the time of its sign', () => {
        const beats = map(beat({ screen: 'foyer-links', playlistId: 'p1' }));
        expect(liveScreens('p1', [left, right], beats, after(60_000))).toEqual([{ screen: left, at: AT }]);
    });

    it('lists a screen that shows a presentation embedding this one, when asked with its ids (Plan.md 120)', () => {
        const beats = map(beat({ screen: 'foyer-links', playlistId: 'outer' }));
        expect(liveScreens(['main', 'outer'], [left, right], beats, after(60_000))).toEqual([{ screen: left, at: AT }]);
        expect(liveScreens('main', [left, right], beats, after(60_000))).toEqual([]);
    });

    it('skips an online screen that shows another playlist', () => {
        const beats = map(beat({ screen: 'foyer-links', playlistId: 'p2' }), beat({ screen: 'foyer-rechts', playlistId: null }));
        expect(liveScreens('p1', [left, right], beats, after(60_000))).toEqual([]);
    });

    it('skips a screen whose sign is older than the window', () => {
        const beats = map(beat({ screen: 'foyer-links', playlistId: 'p1' }));
        expect(liveScreens('p1', [left], beats, after(ALIVE_WINDOW_MS)).length).toBe(1);
        expect(liveScreens('p1', [left], beats, after(ALIVE_WINDOW_MS + 1))).toEqual([]);
    });

    it('skips a screen without a sign of life', () => {
        expect(liveScreens('p1', [left, right], map(beat({ screen: 'other', playlistId: 'p1' })), after(0))).toEqual([]);
    });

    it('gives nothing where the signs cannot be read', () => {
        expect(liveScreens('p1', [left], null, after(0))).toEqual([]);
    });

    it('words the tooltips: all names, the youngest time in the given zone, and the delay of a save', () => {
        const live = [
            { screen: left, at: '2026-10-05T12:30:00Z' },
            { screen: right, at: AT },
        ];
        expect(liveTitle(live, 'Europe/Berlin')).toBe(
            'Läuft gerade auf „Foyer links“, „Foyer rechts“ – laut Lebenszeichen von 14:32',
        );
        expect(liveSaveTitle(live.slice(0, 1))).toBe(
            'Läuft gerade auf „Foyer links“ – nach dem Veröffentlichen dort in etwa 20 Sekunden zu sehen',
        );
    });
});
