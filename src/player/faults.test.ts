import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, reactive } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSlide, makeTemplate, templateBlock, textBlock } from '../model/testing';
import type { Block, SlideDoc } from '../model/schema';
import { provideStageContext, type StageContext } from './context';
import { createFaultLog, FAULT_AGE_MS, FAULT_RETRY_MS } from './faults';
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
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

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
        // The slide stays on show: the next retry finds it healed.
        await vi.advanceTimersByTimeAsync(FAULT_RETRY_MS);
        expect(faults.list()).toEqual([]);
        expect(wrapper.text()).toContain('10:00');
        wrapper.unmount();
    });

    it('stays noted while it fails, however long the slide is on show, and the retries end with the slide', async () => {
        const faults = createFaultLog();
        const { wrapper } = stage(slide, { faults, timeZone: 'Kein/Ort' });
        await vi.advanceTimersByTimeAsync(FAULT_AGE_MS + 3 * FAULT_RETRY_MS);
        expect(faults.list()).toHaveLength(1);
        expect(logged).toHaveBeenCalledTimes(1);
        wrapper.unmount();
        expect(vi.getTimerCount()).toBe(0);
        await vi.advanceTimersByTimeAsync(FAULT_AGE_MS + 1);
        expect(faults.list()).toEqual([]);
    });

    it('is noted for a block inside a template, too', () => {
        const faults = createFaultLog();
        const template = makeTemplate({ blocks: [clock as never] });
        const templated = makeSlide({ name: 'Mit Vorlage', blocks: [templateBlock('v', template.id)] });
        stage(templated, { faults, timeZone: 'Kein/Ort', templates: new Map([[template.id, template]]) }).wrapper.unmount();
        expect(faults.list()).toEqual([{ slide: 'Mit Vorlage', block: 'clock' }]);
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
