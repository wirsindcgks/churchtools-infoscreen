import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, reactive } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSlide, textBlock } from '../model/testing';
import type { Block, SlideDoc } from '../model/schema';
import { provideStageContext, type StageContext } from './context';
import { createFaultLog } from './faults';
import SlideView from './SlideView.vue';

const clock = { id: 'c', type: 'clock', x: 0, y: 0, width: 400, height: 100, format: 'time', style: { fontFamily: 'sans', fontSize: 40, fontWeight: 400, color: '#fff', align: 'left' } } as Block;

function stage(slide: SlideDoc, overrides: Partial<StageContext> = {}) {
    const context = reactive<StageContext>({
        now: new Date('2026-10-04T08:00:00Z'),
        timeZone: 'Europe/Berlin',
        clockConfirmed: true,
        churchName: '',
        appointments: [],
        media: new Map(),
        ...overrides,
    });
    const Host = defineComponent({
        setup() {
            provideStageContext(context);
            return () => h(SlideView, { slide, width: 1920, height: 1080 });
        },
    });
    return { context, wrapper: mount(Host) };
}

describe('a block that fails while it is drawn (Plan.md 149)', () => {
    let logged: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    const slide = makeSlide({ name: 'Sonntag', blocks: [textBlock('a', 'Davor'), clock, textBlock('b', 'Danach')] });

    it('leaves the rest of the slide and is noted, and the block comes back by itself', async () => {
        const faults = createFaultLog();
        // An unknown time zone makes the clock throw.
        const { context, wrapper } = stage(slide, { faults, timeZone: 'Kein/Ort' });
        expect(wrapper.text()).toContain('Davor');
        expect(wrapper.text()).toContain('Danach');
        expect(faults.list()).toEqual([{ slide: 'Sonntag', block: 'clock' }]);

        context.now = new Date('2026-10-04T08:00:01Z');
        await nextTick();
        expect(logged).toHaveBeenCalledTimes(1);

        context.timeZone = 'Europe/Berlin';
        await nextTick();
        expect(wrapper.text()).toContain('10:00');
        wrapper.unmount();
    });

    it('is forgotten when the slide comes on show again without failing', () => {
        const faults = createFaultLog();
        stage(slide, { faults, timeZone: 'Kein/Ort' }).wrapper.unmount();
        expect(faults.list()).toHaveLength(1);
        stage(slide, { faults }).wrapper.unmount();
        expect(faults.list()).toEqual([]);
    });

    it('stays an error where nobody collects them – the designer', () => {
        expect(() => stage(slide, { timeZone: 'Kein/Ort' })).toThrow();
    });
});
