// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive } from 'vue';
import type { Block, MediaDoc } from '../../model/schema';
import { provideStageContext, type StageContext } from '../context';
import VideoView from './VideoView.vue';

describe('a video below the immediate alert (Plan.md 160)', () => {
    let paused: boolean;
    const play = vi.fn(async () => {
        paused = false;
    });

    beforeEach(() => {
        paused = true;
        play.mockClear();
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {
            paused = true;
        });
        vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(() => paused);
    });
    afterEach(() => vi.restoreAllMocks());

    function render(sound: boolean, hushed: boolean) {
        const media = { id: 'm', kind: 'media', fileUrl: 'https://example.invalid/video.mp4', imageUrl: '', mimeType: 'video/mp4' } as unknown as MediaDoc;
        const context = reactive({ media: new Map([['m', media]]), pages: {}, hushed }) as unknown as StageContext;
        const block = { id: 'v', type: 'video', x: 0, y: 0, width: 100, height: 100, mediaId: 'm', fit: 'contain', sound } as unknown as Extract<Block, { type: 'video' }>;
        const wrapper = mount(
            defineComponent({
                setup() {
                    provideStageContext(context);
                    return () => h(VideoView, { block });
                },
            }),
        );
        const element = wrapper.get('video').element as HTMLVideoElement;
        const hush = async (value: boolean) => {
            context.hushed = value;
            await nextTick();
            await nextTick();
        };
        return { element, hush };
    }

    it('is mute while it stands and loud again afterwards', async () => {
        const { element, hush } = render(true, false);
        expect(element.muted).toBe(false);
        await hush(true);
        expect(element.muted).toBe(true);
        await hush(false);
        expect(element.muted).toBe(false);
        expect(play).toHaveBeenCalledTimes(1); // it never stopped
    });

    it('starts again where the browser paused it for the sound', async () => {
        const { element, hush } = render(true, false);
        await hush(true);
        paused = true;
        await hush(false);
        expect(play).toHaveBeenCalledTimes(2);
        expect(paused).toBe(false);
        expect(element.muted).toBe(false);
    });

    it('starts mute while the alert stands and is loud afterwards', async () => {
        const { element, hush } = render(true, true);
        expect(element.muted).toBe(true);
        await hush(false);
        expect(element.muted).toBe(false);
    });

    it('stays mute without sound', async () => {
        const { element, hush } = render(false, false);
        await hush(true);
        await hush(false);
        expect(element.muted).toBe(true);
    });
});
