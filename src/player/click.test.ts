import { describe, expect, it } from 'vitest';
import type { SlideDoc } from '../model/schema';
import { canStepSlide, reportsPosition, songOf, songsheetOf, songsheetOfSlides } from './click';

const block = (id: string, type: string, extra: Record<string, unknown> = {}) => ({ id, type, ...extra }) as unknown as SlideDoc['blocks'][number];

describe('songsheetOf (Plan.md 124 D)', () => {
    it('has no source without a songsheet block', () => {
        expect(songsheetOf({ blocks: [block('t', 'text')] }, { s: 3 })).toBeUndefined();
    });

    it('names the event the first songsheet block follows', () => {
        expect(songsheetOf({ blocks: [block('t', 'text'), block('a', 'songsheet'), block('b', 'songsheet')] }, { a: 3, b: 4 })).toEqual({ source: 'agenda', eventId: 3 });
    });

    it('names the rehearsal for a block with that source, whatever event is reported', () => {
        expect(songsheetOf({ blocks: [block('a', 'songsheet', { source: 'rehearsal' })] }, { a: 3 })).toEqual({ source: 'rehearsal' });
    });

    it('is unknown (true) where the block has not reported an event', () => {
        expect(songsheetOf({ blocks: [block('a', 'songsheet')] }, {})).toBe(true);
    });
});

describe('songsheetOf: lines per part (Plan.md 159)', () => {
    it('says how many lines the block shows, four unsaid', () => {
        expect(songsheetOf({ blocks: [block('a', 'songsheet', { sectionLines: 2 })] }, { a: 3 })).toEqual({ source: 'agenda', eventId: 3, lines: 2 });
        expect(songsheetOf({ blocks: [block('a', 'songsheet', { source: 'rehearsal', sectionLines: 6 })] }, {})).toEqual({ source: 'rehearsal', lines: 6 });
        expect(songsheetOf({ blocks: [block('a', 'songsheet', { sectionLines: 4 })] }, { a: 3 })).toEqual({ source: 'agenda', eventId: 3 });
    });
});

describe('songsheetOfSlides (Plan.md 135 B)', () => {
    const slides = [{ blocks: [block('t', 'text')] }, { blocks: [block('a', 'songsheet')] }, { blocks: [block('b', 'songsheet', { source: 'rehearsal' })] }];

    it('is the first songsheet of any slide – the presentation\'s, not the slide\'s on show', () => {
        expect(songsheetOfSlides(slides, { a: 3 })).toEqual({ source: 'agenda', eventId: 3 });
        expect(songsheetOfSlides([slides[0]!, slides[2]!], {})).toEqual({ source: 'rehearsal' });
    });

    it('is unknown where the block has not reported an event, and none without a songsheet', () => {
        expect(songsheetOfSlides(slides, {})).toBe(true);
        expect(songsheetOfSlides([slides[0]!], { a: 3 })).toBeUndefined();
        expect(songsheetOfSlides([], {})).toBeUndefined();
    });
});

describe('reportsPosition (Plan.md 135 B)', () => {
    it('is true for a screen released for the rehearsal or for the clicks', () => {
        expect(reportsPosition('s1', ['s1'], undefined)).toBe(true);
        expect(reportsPosition('s1', undefined, ['s1', 's2'])).toBe(true);
        expect(reportsPosition('s1', ['s2'], ['s2'])).toBe(false);
        expect(reportsPosition('s1', undefined, undefined)).toBe(false);
    });
});

describe('canStepSlide (Plan.md 124: forward starts over, back holds)', () => {
    it('steps inside the list', () => {
        expect(canStepSlide(1, 3, 1)).toBe(true);
        expect(canStepSlide(1, 3, -1)).toBe(true);
    });

    it('forward on the last slide starts over, back on the first does nothing (user, 2026-11-27)', () => {
        expect(canStepSlide(2, 3, 1)).toBe(true);
        expect(canStepSlide(0, 3, -1)).toBe(false);
        expect(canStepSlide(0, 3, 1)).toBe(true);
        expect(canStepSlide(2, 3, -1)).toBe(true);
    });

    it('does not step without slides, and with a single one only stays', () => {
        expect(canStepSlide(0, 0, 1)).toBe(false);
        expect(canStepSlide(0, 1, 1)).toBe(false);
        expect(canStepSlide(0, 1, -1)).toBe(false);
    });
});

describe('songOf (Plan.md 148)', () => {
    const live = { index: 2, set: true, switchMs: 5, addSeconds: 0, offsetMs: 123 };
    const choice = { eventId: 7, itemIndex: 2, section: 1, at: '2026-12-23T10:00:00Z' };
    const agenda = { source: 'agenda' as const, eventId: 7 };

    it('reports agenda and choice of the event, without the offset of the clock', () => {
        expect(songOf(agenda, { positions: { 7: live }, controls: { 7: choice } }, undefined)).toEqual({ live: { index: 2, set: true, switchMs: 5, addSeconds: 0 }, choice });
        expect(songOf(agenda, { positions: { 7: null }, controls: {} }, undefined)).toEqual({ live: null, choice: null });
    });

    it('reports nothing until both are read, or without a known source', () => {
        expect(songOf(agenda, { positions: { 7: live } }, undefined)).toEqual({});
        expect(songOf(agenda, { positions: {}, controls: {} }, undefined)).toEqual({});
        expect(songOf(agenda, undefined, undefined)).toEqual({});
        expect(songOf(true, undefined, null)).toEqual({});
        expect(songOf(undefined, undefined, null)).toEqual({});
    });

    it('reports the choice of the rehearsal, none included', () => {
        const song = { kind: 'rehearsal' as const, songId: 9, arrangementId: 4, section: 0, at: '2026-12-23T10:00:00Z' };
        expect(songOf({ source: 'rehearsal' }, undefined, song)).toEqual({ song });
        expect(songOf({ source: 'rehearsal' }, undefined, null)).toEqual({ song: null });
        expect(songOf({ source: 'rehearsal' }, undefined, undefined)).toEqual({});
    });
});
