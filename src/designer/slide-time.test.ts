import { describe, expect, it } from 'vitest';
import { slideTimeNote, slideTimeText, wallDate } from './slide-time';

const now = new Date('2026-12-24T17:00:00Z');

describe('the time of a slide in words (Plan.md 149 D1)', () => {
    it('leaves out this year and midnight', () => {
        expect(wallDate('2026-12-27T00:00', now)).toBe('27.12.');
        expect(wallDate('2027-01-06T18:30', now)).toBe('06.01.2027, 18:30');
        expect(wallDate('irgendwas', now)).toBe('irgendwas');
    });

    it('says what comes next: the start, the end or that it is over', () => {
        const text = (showFrom?: string, showUntil?: string) => slideTimeText({ showFrom, showUntil }, now, 'Europe/Berlin');
        expect(text()).toBeNull();
        expect(text('2026-12-25T00:00', '2026-12-27T00:00')).toBe('ab 25.12.');
        expect(text('2026-12-01T00:00', '2026-12-27T00:00')).toBe('bis 27.12.');
        expect(text('2026-12-01T00:00')).toBeNull();
        expect(text(undefined, '2026-12-24T18:00')).toBe('abgelaufen');
    });

    it('is short in the slide list, and silent while the slide shows', () => {
        const note = (showFrom?: string, showUntil?: string) => slideTimeNote({ showFrom, showUntil }, now, 'Europe/Berlin');
        expect(note(undefined, '2026-12-27T09:00')).toBeNull();
        expect(note('2026-12-25T18:30')).toBe('ab 25.12.');
        expect(note(undefined, '2026-12-24T18:00')).toBe('abgelaufen');
    });
});
