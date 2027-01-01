import { describe, expect, it } from 'vitest';
import { readHeartbeat } from './heartbeat';

describe('readHeartbeat (Plan.md 59, 111)', () => {
    const raw = { kind: 'heartbeat', screen: 'foyer', at: '2026-10-05T12:32:00Z', version: '0.48.2', playlistId: 'p1', clockConfirmed: true };

    it('reads contentAt when it is a string', () => {
        expect(readHeartbeat({ ...raw, contentAt: '2026-10-05T10:00:00Z' })?.contentAt).toBe('2026-10-05T10:00:00Z');
    });

    it('leaves it out when it is missing, empty or not a string', () => {
        for (const contentAt of [undefined, '', 5, null, {}]) {
            expect(readHeartbeat({ ...raw, contentAt })).not.toHaveProperty('contentAt');
        }
    });

    it('reads which alert the screen shows only as a string (Plan.md 160)', () => {
        expect(readHeartbeat({ ...raw, alertAt: '2026-10-05T10:00:00Z' })?.alertAt).toBe('2026-10-05T10:00:00Z');
        for (const alertAt of [undefined, '', 5, null, {}]) expect(readHeartbeat({ ...raw, alertAt })).not.toHaveProperty('alertAt');
    });

    it('reads the deviation of the clock only as a number and only while the clock is wrong', () => {
        expect(readHeartbeat({ ...raw, clockConfirmed: false, clockSkewMs: 3_600_000 })?.clockSkewMs).toBe(3_600_000);
        expect(readHeartbeat({ ...raw, clockSkewMs: 3_600_000 })).not.toHaveProperty('clockSkewMs');
        for (const clockSkewMs of ['5', null, Number.NaN, {}]) {
            expect(readHeartbeat({ ...raw, clockConfirmed: false, clockSkewMs })).not.toHaveProperty('clockSkewMs');
        }
    });

    it('reads the failing blocks and skips what it does not understand', () => {
        const faults = [{ slide: 'Sonntag', block: 'clock' }];
        expect(readHeartbeat({ ...raw, faults: [...faults, null, 5, { slide: 1, block: 'x' }] })?.faults).toEqual(faults);
        for (const bad of [undefined, 'x', [], [null]]) expect(readHeartbeat({ ...raw, faults: bad })).not.toHaveProperty('faults');
    });

    it('reads what the screen sees of the events and skips what it does not understand (Plan.md 156)', () => {
        const calendars = [{ id: 2, events: 0 }, { id: 3, events: 5 }];
        expect(readHeartbeat({ ...raw, agenda: { calendars: [...calendars, null, { id: 'x', events: 1 }, { id: 4, events: -1 }] } })?.agenda).toEqual({ calendars });
        expect(readHeartbeat({ ...raw, agenda: { calendars: [], denied: 'events' } })?.agenda).toEqual({ calendars: [], denied: 'events' });
        for (const bad of [undefined, null, 'x', {}, { calendars: [] }, { calendars: [], denied: 'x' }]) expect(readHeartbeat({ ...raw, agenda: bad })).not.toHaveProperty('agenda');
    });

    it('still reads a sign of life of an older player', () => {
        expect(readHeartbeat(raw)).toMatchObject({ screen: 'foyer', version: '0.48.2' });
    });
});
