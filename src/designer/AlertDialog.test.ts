// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_THEME, type Block } from '../model/schema';
import { makePlaylist, makeScreen, makeSlide, textBlock } from '../model/testing';
import { MemoryKv } from '../store/memory-kv';
import { ScreenRepository } from '../store/screen-repository';
import AlertDialog from './AlertDialog.vue';
import { createBlock } from './ops';

describe('the dialog of the immediate alert (Plan.md 160)', () => {
    let repo: ScreenRepository;

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        vi.setSystemTime(new Date('2027-01-03T09:30:00Z'));
        vi.stubGlobal('ResizeObserver', class {
            observe() {}
            disconnect() {}
        });
        repo = new ScreenRepository(new MemoryKv());
        const sheet = createBlock('songsheet', { width: 1920, height: 1080 }, [2], DEFAULT_THEME) as Block;
        await repo.saveScreen(
            { screen: makeScreen({ id: 'foyer', name: 'Foyer' }), playlists: [makePlaylist({ slideIds: ['a'] })], slides: [makeSlide({ id: 'a', blocks: [textBlock('t')] })] },
            { expectedRevision: null, updatedBy: 'Anna' },
        );
        await repo.saveScreen(
            { screen: makeScreen({ id: 'stage', slug: 'buehne', name: 'Bühne', defaultPlaylistId: 'songs' }), playlists: [makePlaylist({ id: 'songs', slideIds: ['b'] })], slides: [makeSlide({ id: 'b', blocks: [sheet] })] },
            { expectedRevision: null, updatedBy: 'Anna' },
        );
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    async function open() {
        const wrapper = mount(AlertDialog, {
            attachTo: document.body,
            props: { repository: repo, author: 'Anna', theme: DEFAULT_THEME, timeZone: 'Europe/Berlin' },
            global: { stubs: { StageView: true } },
        });
        await flushPromises();
        const get = (id: string) => wrapper.get<HTMLInputElement>(`[data-testid="${id}"]`);
        const locked = () => (get('alert-send').element as unknown as HTMLButtonElement).disabled;
        return { wrapper, get, locked };
    }

    it('preselects the screens without song, and sends with an end counted from the click', async () => {
        const { wrapper, get, locked } = await open();
        expect(get('alert-screen-foyer').element.checked).toBe(true);
        expect(get('alert-screen-stage').element.checked).toBe(false);
        expect(wrapper.text()).toContain('zeigt Liedblatt');
        expect(locked()).toBe(true);
        await get('alert-title').setValue('Fällt aus');
        expect(get('alert-send').text()).toBe('Auf 1 Bildschirm zeigen');
        expect(locked()).toBe(false);
        vi.setSystemTime(new Date('2027-01-03T09:40:00Z'));
        await get('alert-send').trigger('click');
        await flushPromises();
        expect(await repo.loadAlert()).toMatchObject({ title: 'Fällt aus', look: 'urgent', until: '2027-01-03T11:40', screenIds: ['foyer'] });
        expect(wrapper.emitted('saved')).toHaveLength(1);
    });

    it('takes no typing and does not close while it is being sent (Plan.md 161)', async () => {
        const { wrapper, get } = await open();
        await get('alert-title').setValue('Fällt aus');
        let goOn: () => void = () => undefined;
        vi.spyOn(repo, 'saveAlert').mockImplementationOnce(async () => {
            await new Promise<void>((resolve) => (goOn = resolve));
            throw new Error('weg');
        });
        await get('alert-send').trigger('click');
        expect(get('alert-dialog').attributes('inert')).toBeDefined();
        await get('alert-dialog').trigger('keydown', { key: 'Escape' });
        expect(wrapper.emitted('close')).toBeUndefined();
        goOn();
        await flushPromises();
        expect(get('alert-dialog').attributes('inert')).toBeUndefined();
    });

    it('stays locked without a screen, and with an end that is over or more than a day away', async () => {
        const { get, locked, wrapper } = await open();
        await get('alert-title').setValue('Fällt aus');
        await get('alert-screen-foyer').setValue(false);
        expect(locked()).toBe(true);
        await get('alert-screen-foyer').setValue(true);
        await get('alert-span-until').trigger('click');
        await get('alert-until').setValue('2027-01-03T10:00');
        expect(get('alert-problem').text()).toContain('vorbei');
        expect(locked()).toBe(true);
        await get('alert-until').setValue('2027-01-04T10:31');
        expect(get('alert-problem').text()).toContain('24 Stunden');
        expect(locked()).toBe(true);
        await get('alert-until').setValue('2027-01-04T10:30');
        expect(wrapper.find('[data-testid="alert-problem"]').exists()).toBe(false);
        expect(locked()).toBe(false);
    });

    it('opens the running one to change it, and reloads after someone else saved in between', async () => {
        const first = { title: 'Alt', look: 'note' as const, until: '2027-01-03T12:00', screenIds: ['stage', 'deleted'] };
        await repo.saveAlert(first, { expectedRevision: null, updatedBy: 'Ben' });
        const { get, wrapper } = await open();
        expect(get('alert-title').element.value).toBe('Alt');
        expect(get('alert-until').element.value).toBe('2027-01-03T12:00');
        expect(get('alert-screen-stage').element.checked).toBe(true);
        expect(get('alert-send').text()).toBe('Auf 1 Bildschirm zeigen');

        await repo.saveAlert({ ...first, title: 'Von Ben' }, { expectedRevision: 1, updatedBy: 'Ben' });
        await get('alert-title').setValue('Von Anna');
        await get('alert-send').trigger('click');
        await flushPromises();
        expect(wrapper.text()).toContain('Ben hat die Sofortmeldung inzwischen geändert.');
        expect((await repo.loadAlert())?.title).toBe('Von Ben');
        await get('alert-reload').trigger('click');
        await flushPromises();
        expect(get('alert-title').element.value).toBe('Von Ben');
    });

    it('keeps what was typed when someone ended it in between, and sends it as a new one', async () => {
        await repo.saveAlert({ title: 'Alt', look: 'note', until: '2027-01-03T12:00', screenIds: ['foyer'] }, { expectedRevision: null, updatedBy: 'Ben' });
        const { get, wrapper } = await open();
        await repo.endAlert({ expectedRevision: 1, updatedBy: 'Ben' });
        await get('alert-title').setValue('Von Anna');
        await get('alert-send').trigger('click');
        await flushPromises();
        expect(get('alert-ended').text()).toContain('beendet');
        expect(await repo.loadAlert()).toBeNull();
        expect(get('alert-title').element.value).toBe('Von Anna');
        await get('alert-send').trigger('click');
        await flushPromises();
        expect((await repo.loadAlert())?.title).toBe('Von Anna');
        expect(wrapper.emitted('saved')).toHaveLength(1);
    });

    it('does not overwrite a new one sent after the opened one was ended', async () => {
        const first = { title: 'Alt', look: 'note' as const, until: '2027-01-03T12:00', screenIds: ['foyer'] };
        await repo.saveAlert(first, { expectedRevision: null, updatedBy: 'Ben' });
        const { get, wrapper } = await open();
        await repo.endAlert({ expectedRevision: 1, updatedBy: 'Ben' });
        await repo.saveAlert({ ...first, title: 'Neu von Ben' }, { expectedRevision: null, updatedBy: 'Ben', now: new Date('2027-01-03T09:31:00Z') });
        await get('alert-send').trigger('click');
        await flushPromises();
        expect(wrapper.text()).toContain('Ben hat die Sofortmeldung inzwischen geändert.');
        expect((await repo.loadAlert())?.title).toBe('Neu von Ben');
    });

    it('locks the send when the time of the opened one runs out', async () => {
        await repo.saveAlert({ title: 'Alt', look: 'note', until: '2027-01-03T10:31', screenIds: ['foyer'] }, { expectedRevision: null, updatedBy: 'Ben' });
        const { get, locked } = await open();
        expect(locked()).toBe(false);
        vi.setSystemTime(new Date('2027-01-03T09:31:10Z'));
        vi.advanceTimersByTime(5000);
        await flushPromises();
        expect(get('alert-problem').text()).toContain('vorbei');
        expect(locked()).toBe(true);
    });

    it('replaces one whose time is over by a new one', async () => {
        await repo.saveAlert({ title: 'Gestern', look: 'note', until: '2027-01-02T12:00', screenIds: ['stage'] }, { expectedRevision: null, updatedBy: 'Ben' });
        const save = vi.spyOn(repo, 'saveAlert');
        const { get } = await open();
        expect(get('alert-title').element.value).toBe('');
        expect(get('alert-screen-foyer').element.checked).toBe(true);
        await get('alert-title').setValue('Neu');
        await get('alert-send').trigger('click');
        await flushPromises();
        expect(save).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ expectedRevision: 1, replacesExpired: true }));
    });
});
