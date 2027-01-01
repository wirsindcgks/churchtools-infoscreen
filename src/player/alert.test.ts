import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, type AlertDoc } from '../model/schema';
import { alertShown } from './alert';

const alert: AlertDoc = { schema: { ...SCHEMA_VERSION }, kind: 'alert', id: 'alert', title: 'Fällt aus', look: 'urgent', until: '2027-01-03T11:30', screenIds: ['a'], revision: 1, updatedBy: 'Anna' };

describe('alertShown (Plan.md 160)', () => {
    it('is shown until its time in the church’s zone, not a minute longer', () => {
        expect(alertShown(alert, new Date('2027-01-03T10:29:59Z'), 'Europe/Berlin')).toBe(true);
        expect(alertShown(alert, new Date('2027-01-03T10:30:00Z'), 'Europe/Berlin')).toBe(false);
        expect(alertShown(alert, new Date('2027-01-03T10:30:00Z'), 'UTC')).toBe(true);
    });

    it('is not shown without an alert', () => {
        expect(alertShown(null, new Date(), 'Europe/Berlin')).toBe(false);
        expect(alertShown(undefined, new Date(), 'Europe/Berlin')).toBe(false);
    });
});
