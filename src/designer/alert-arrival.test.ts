import { describe, expect, it } from 'vitest';
import type { HeartbeatDoc } from '../model/heartbeat';
import { SCHEMA_VERSION, type AlertDoc } from '../model/schema';
import { makeScreen } from '../model/testing';
import { alertArrival, arrivalSummary } from './alert-arrival';

const ZONE = 'Europe/Berlin';
const SENT = '2026-10-04T08:00:00.000Z';
const alert: AlertDoc = { schema: { ...SCHEMA_VERSION }, kind: 'alert', id: 'alert', title: 'Fällt aus', look: 'urgent', until: '2026-10-04T11:30', screenIds: ['screen-1', 'gone'], revision: 1, updatedBy: 'Anna', updatedAt: SENT };
const after = (ms: number) => new Date(Date.parse(SENT) + ms);
const beat = (ago: number, now: Date, alertAt?: string): HeartbeatDoc => ({ kind: 'heartbeat', screen: 'foyer', at: new Date(now.getTime() - ago).toISOString(), version: '1', playlistId: 'p1', clockConfirmed: true, ...(alertAt ? { alertAt } : {}) });

describe('alertArrival (Plan.md 160)', () => {
    const now = after(30_000);

    it('has arrived when the screen names this state, also when it went offline since', () => {
        expect(alertArrival(alert, beat(0, now, SENT), now, ZONE)).toBe('arrived');
        expect(alertArrival(alert, beat(60 * 60_000, now, SENT), now, ZONE)).toBe('arrived');
    });

    it('is unknown without a readable sign of life or a stamp', () => {
        expect(alertArrival(alert, undefined, now, ZONE)).toBe('unknown');
        expect(alertArrival(alert, { ...beat(0, now), at: 'x' }, now, ZONE)).toBe('unknown');
        expect(alertArrival({ ...alert, updatedAt: undefined }, beat(0, now), now, ZONE)).toBe('unknown');
    });

    it('says offline at once for a screen without connection', () => {
        expect(alertArrival(alert, beat(16 * 60_000, now), now, ZONE)).toBe('offline');
    });

    it('waits two minutes before it calls it missing, also with the alert before', () => {
        expect(alertArrival(alert, beat(0, after(119_999), 'older'), after(119_999), ZONE)).toBe('pending');
        expect(alertArrival(alert, beat(0, after(120_000), 'older'), after(120_000), ZONE)).toBe('missing');
        expect(alertArrival(alert, beat(0, after(-5_000)), after(-5_000), ZONE)).toBe('pending');
    });

    it('sums up the chosen screens that still exist, and says nothing without signs of life or alert', () => {
        const screens = [makeScreen({ id: 'screen-1', slug: 'foyer', name: 'Foyer' })];
        const now2 = after(0);
        expect(arrivalSummary(alert, screens, new Map([['foyer', beat(0, now2, SENT)]]), now2, ZONE)).toEqual({
            arrived: 1,
            total: 1,
            names: { arrived: ['Foyer'], pending: [], offline: [], missing: [], unknown: [] },
        });
        expect(arrivalSummary(alert, screens, null, now2, ZONE)).toBeNull();
        expect(arrivalSummary(null, screens, new Map(), now2, ZONE)).toBeNull();
        expect(arrivalSummary(alert, screens, new Map(), after(24 * 3_600_000), ZONE)).toBeNull();
    });
});
