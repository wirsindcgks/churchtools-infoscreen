import { describe, expect, it } from 'vitest';
import { minutesLeft, untilAfter, untilProblem, whenWords } from './alert-time';

const BERLIN = 'Europe/Berlin';
const at = (iso: string) => new Date(iso);

describe('the end of an immediate alert (Plan.md 160)', () => {
    it('is the wall time of the church after the chosen span', () => {
        expect(untilAfter(at('2027-01-03T09:30:00Z'), 60, BERLIN)).toBe('2027-01-03T11:30');
        expect(untilAfter(at('2027-01-03T22:30:00Z'), 60, BERLIN)).toBe('2027-01-04T00:30');
    });

    it('counts real hours across the spring change', () => {
        const now = at('2027-03-28T00:30:00Z'); // 01:30, one hour later the clock shows 03:30
        expect(untilAfter(now, 60, BERLIN)).toBe('2027-03-28T03:30');
        expect(minutesLeft('2027-03-28T03:30', now, BERLIN)).toBe(60);
    });

    it('never ends in the past when the clocks go back', () => {
        const now = at('2027-10-31T00:45:00Z'); // 02:45 summer time; half an hour later the clock shows 02:15
        expect(untilAfter(now, 30, BERLIN)).toBe('2027-10-31T03:15');
        expect(untilProblem(untilAfter(now, 30, BERLIN), now, BERLIN)).toBeNull();
    });

    it('must be ahead and at most a day away, also across a change of the clocks', () => {
        const now = at('2027-03-27T11:00:00Z'); // 12:00; 24 hours later the clock shows 13:00
        expect(untilProblem('', now, BERLIN)).toBe('missing');
        expect(untilProblem('2027-03-27T12:00', now, BERLIN)).toBe('past');
        expect(untilProblem('2027-03-27T12:01', now, BERLIN)).toBeNull();
        expect(untilProblem('2027-03-28T13:00', now, BERLIN)).toBeNull();
        expect(untilProblem('2027-03-28T13:01', now, BERLIN)).toBe('long');
    });

    it('names the day only when it is not today', () => {
        const now = at('2027-01-01T22:00:00Z'); // 23:00
        expect(whenWords('2027-01-01T23:30', now, BERLIN)).toBe('23:30');
        expect(whenWords('2027-01-02T09:00', now, BERLIN)).toMatch(/^Sa\., 02\.01\., 09:00$/);
    });
});
