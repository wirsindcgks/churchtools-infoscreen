import { describe, expect, it } from 'vitest';
import { makeSlide } from '../model/testing';
import { slidePhase, slideShown } from './slide-time';

const BERLIN = 'Europe/Berlin';
// 18:00 in Berlin.
const now = new Date('2026-12-24T17:00:00Z');

describe('the time of a slide (Plan.md 149 D1)', () => {
    it('shows a slide without a time always, and a switched-off one never', () => {
        expect(slideShown(makeSlide(), now, BERLIN)).toBe(true);
        expect(slideShown(makeSlide({ enabled: false, showFrom: '2026-12-01T00:00' }), now, BERLIN)).toBe(false);
    });

    it('starts with the minute of "ab" and ends with the minute of "bis"', () => {
        expect(slidePhase({ showFrom: '2026-12-24T18:01' }, now, BERLIN)).toBe('later');
        expect(slidePhase({ showFrom: '2026-12-24T18:00' }, now, BERLIN)).toBe('now');
        expect(slidePhase({ showUntil: '2026-12-24T18:01' }, now, BERLIN)).toBe('now');
        expect(slidePhase({ showUntil: '2026-12-24T18:00' }, now, BERLIN)).toBe('over');
    });

    it('counts in the time zone of the church, not of the device', () => {
        expect(slidePhase({ showFrom: '2026-12-24T18:00' }, now, 'America/New_York')).toBe('later');
    });

    it('never shows a slide whose end lies before its start', () => {
        const wrong = { showFrom: '2026-12-26T00:00', showUntil: '2026-12-25T00:00' };
        for (const day of ['2026-12-24', '2026-12-25', '2026-12-27']) expect(slidePhase(wrong, new Date(`${day}T12:00:00Z`), BERLIN)).not.toBe('now');
    });
});
