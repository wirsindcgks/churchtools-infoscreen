import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RehearsalCatalogDoc } from '../agenda/control';
import type { AgendaEvent, LiveItem } from '../agenda/live';
import type { PositionDoc } from '../model/position';
import { churchToolsPlayerData } from '../player/data';
import type { SongResponse } from '../ct/api';
import * as ctApi from '../ct/api';
import { t } from '../i18n/designer';
import ControlView from './ControlView.vue';
import { controlMemory } from './control-memory';
import { limitedUntil } from './control-pace';

const store = vi.hoisted(() => ({ repository: null as unknown }));
vi.mock('vue-router', () => ({ useRouter: () => ({ options: { history: { state: { back: null } } } }) }));
vi.mock('../ct/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../ct/client')>()), currentPerson: vi.fn(async () => ({})), displayName: () => 'Max' }));
vi.mock('../ct/api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../ct/api')>()),
    fetchTimeZone: vi.fn(async () => 'Europe/Berlin'),
    fetchCalendars: vi.fn(async () => [{ id: 1 }]),
    fetchSong: vi.fn(async () => ({ id: 9, name: 'Lied', arrangements: [{ id: 4 }] })),
    searchSongs: vi.fn(async () => []),
}));
vi.mock('../player/data', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../player/data')>()),
    loadArrangementSheet: vi.fn(async () => ({ sections: [{ label: 'Strophe', lines: [{ text: 'Halleluja', chords: [{ at: 0, chord: 'C' }] }] }, { label: 'Refrain', lines: [] }] })),
}));
vi.mock('../store/backend', () => ({ getRepository: vi.fn(async () => ({ repository: store.repository })) }));

/** What the ChurchTools client throws without a network. */
const noAnswer = Object.assign(new Error('Network Error'), { isAxiosError: true });
const NOW = new Date('2026-11-26T09:00:00Z');
const items = [
    { title: '', duration: 0, song: false, beforeEvent: true } as LiveItem,
    { title: 'Segenslied', duration: 300, song: true, beforeEvent: false, sheet: { sections: [{ label: 'Strophe 1', lines: [] }, { label: 'Refrain', lines: [] }] } } as unknown as LiveItem,
    { title: 'Halleluja', duration: 300, song: true, beforeEvent: false, sheet: { sections: [{ label: 'Strophe', lines: [] }] } } as unknown as LiveItem,
];
const event: AgendaEvent = { eventId: 7, calendarId: 1, startMs: NOW.getTime() + 30 * 60_000, endMs: NOW.getTime() + 90 * 60_000, items };

const catalog = (over: Partial<RehearsalCatalogDoc> = {}): RehearsalCatalogDoc => ({
    kind: 'rehearsalCatalog',
    screens: [{ id: 's1', name: 'Bühne' }],
    playlists: [{ id: 'p1', name: 'Probenblatt' }],
    clickScreens: [],
    at: NOW.toISOString(),
    ...over,
});
const position = (over: Partial<PositionDoc> = {}): PositionDoc => ({ kind: 'position', screenId: 's1', playlistId: 'p1', playlistName: 'Ablauf', advance: 'time', seq: 0, at: NOW.toISOString(), ...over });
const slides = { advance: 'click' as const, slideId: 'b', number: 2, total: 3, slides: [{ id: 'a', name: 'Begrüßung' }, { id: 'b', name: 'Lieder' }, { id: 'c', name: 'Segen' }] };

function setup(read: { catalog: RehearsalCatalogDoc | null; positions?: Record<string, PositionDoc | null>; rehearsal?: unknown }) {
    const repository = {
        controlCategoryId: vi.fn(async () => 1),
        readRehearsalScreens: vi.fn(async () => ({ catalog: read.catalog, overrides: {} })),
        readPosition: vi.fn(async (id: string) => read.positions?.[id] ?? null),
        readControls: vi.fn(async () => ({})),
        readRehearsal: vi.fn(async () => read.rehearsal ?? null),
        writeRehearsal: vi.fn(async () => {}),
        writeOverride: vi.fn<(doc: unknown) => Promise<void>>(async () => {}),
        readClick: vi.fn(async () => null),
        writeClick: vi.fn(async () => {}),
        writeControl: vi.fn(async () => {}),
    };
    store.repository = repository;
    // The buttons go to the bar of the page (Plan.md 135 A) – here they stay in place, so the wrapper finds them.
    const wrapper = mount(ControlView, { global: { stubs: { teleport: true } } });
    return { wrapper, repository };
}

describe('ControlView (Plan.md 135 C)', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
        vi.setSystemTime(NOW);
        localStorage.clear();
        // A phone: jsdom's own window is 1024 × 768, wide enough for the text beside the tiles.
        vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
        Object.assign(controlMemory, { monitors: null, monitorId: null, events: null, eventId: null, timeZone: null });
        limitedUntil.value = 0;
        vi.spyOn(churchToolsPlayerData, 'agendaEvents').mockResolvedValue([event]);
        vi.spyOn(churchToolsPlayerData, 'agendaPosition').mockResolvedValue(null);
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('shows the service alone without a released screen: no card, the song with "Danach", the buttons', async () => {
        const { wrapper, repository } = setup({ catalog: catalog({ screens: [] }) });
        await flushPromises();
        expect(wrapper.find('[data-testid="control-monitor"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="control-area"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="control-plan"]').text()).toContain('Segenslied');
        expect(wrapper.get('[data-testid="control-current"]').text()).toContain('Strophe 1');
        expect(wrapper.get('[data-testid="control-after"]').text()).toBe('Danach · HallelujaWeiter');
        expect(wrapper.get('[data-testid="step-hint"]').text()).toBe('Als Nächstes: Refrain');
        expect(repository.readPosition).not.toHaveBeenCalled();
    });

    it('says neither "Wird geladen" nor "kein Ablauf" at once on a second visit after a day without a service', async () => {
        const events = vi.mocked(churchToolsPlayerData.agendaEvents).mockResolvedValue([]);
        const first = setup({ catalog: catalog({ screens: [] }) });
        await flushPromises();
        expect(first.wrapper.text()).toContain('Heute steht kein Ablauf');
        first.wrapper.unmount();
        // The memory may be of yesterday: nothing is claimed before it was read, and a slow reading says that it loads.
        let answer: (list: AgendaEvent[]) => void = () => undefined;
        events.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        const second = setup({ catalog: catalog({ screens: [] }) });
        await flushPromises();
        expect(second.wrapper.get('[data-testid="control-service"]').text()).toBe('');
        await vi.advanceTimersByTimeAsync(1600);
        expect(second.wrapper.text()).toContain('Wird geladen');
        answer([event]);
        await flushPromises();
        expect(second.wrapper.text()).toContain('Segenslied');
        second.wrapper.unmount();
    });

    it('stays at the end of the song: "Vor" grey with the hint, "Danach" leads on', async () => {
        // The service runs: the first song began a minute ago.
        vi.spyOn(churchToolsPlayerData, 'agendaPosition').mockResolvedValue({ index: 1, set: true, switchMs: NOW.getTime() - 60_000, addSeconds: 0, offsetMs: 0 });
        const { wrapper, repository } = setup({ catalog: null });
        await flushPromises();
        await wrapper.get('[data-testid="step-forward"]').trigger('click');
        await flushPromises();
        expect(repository.writeControl).toHaveBeenCalledWith(expect.objectContaining({ eventId: 7, itemIndex: 1, section: 1, by: 'Max' }));
        await vi.advanceTimersByTimeAsync(2600);
        // The writing came back: the choice is the second part, the last one.
        expect(wrapper.get('[data-testid="step-forward"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('[data-testid="control-current"] [data-testid="control-end"]').text()).toBe('Letzter Teil – nächstes Lied über „Danach“.');
        await wrapper.get('[data-testid="control-after"]').trigger('click');
        expect(repository.writeControl).toHaveBeenLastCalledWith(expect.objectContaining({ itemIndex: 2, section: 0 }));
    });

    it('steps by as many lines as the monitor shows and keeps the place in the parts of the sheet (Plan.md 159)', async () => {
        const sheet = { sections: [{ label: 'Strophe 1', lines: ['a', 'b', 'c', 'd'].map((text) => ({ text, chords: [] })) }] };
        vi.spyOn(churchToolsPlayerData, 'agendaEvents').mockResolvedValue([{ ...event, items: [items[0]!, { ...items[1]!, sheet }] }]);
        // The service runs: before it a choice does not count yet.
        vi.spyOn(churchToolsPlayerData, 'agendaPosition').mockResolvedValue({ index: 1, set: true, switchMs: NOW.getTime() - 60_000, addSeconds: 0, offsetMs: 0 });
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'agenda', eventId: 7, lines: 2 } }) } });
        await flushPromises();
        expect(wrapper.get('[data-testid="part-step"]').text()).toBe('1 von 2');
        // One button for the part; "Vor" goes through its steps.
        expect(wrapper.findAll('[data-testid="control-current"] .part').map((b) => b.get('.name').text())).toEqual(['Strophe 1']);
        expect(wrapper.get('[data-testid="step-forward"]').text()).toContain('Strophe 1 (2/2)');
        await wrapper.get('[data-testid="step-forward"]').trigger('click');
        await flushPromises();
        expect(repository.writeControl).toHaveBeenCalledWith(expect.objectContaining({ itemIndex: 1, section: 0, line: 2, lines: 2 }));
        expect(wrapper.get('[data-testid="part-step"]').text()).toBe('2 von 2');
    });

    it('shows the card with the chip of the service and its song, for the event the screen follows', async () => {
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'agenda', eventId: 7 } }) } });
        await flushPromises();
        // The back button is the arrow alone (Plan.md 137 A).
        expect(wrapper.get('[data-testid="control-back"]').text()).toBe('');
        expect(wrapper.get('[data-testid="monitor-name"]').text()).toBe('Bühne');
        expect(wrapper.get('[data-testid="monitor-chip"]').text()).toBe('Gottesdienst');
        expect(wrapper.get('[data-testid="monitor-detail"]').text()).toBe('10:30');
        // No "?" with a sentence about who follows: it brought nothing (user, 2026-11-27).
        expect(wrapper.find('[data-testid="monitor-info"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="control-current"]').text()).toContain('Segenslied');
        // The plan stands in the card, not as a card of its own; one screen: no "Wechseln".
        expect(wrapper.find('[data-testid="control-plan"]').exists()).toBe(false);
        // The line under the band is gone: what runs is the blue tile (Plan.md 159).
        expect(wrapper.find('[data-testid="monitor-line"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="monitor-switch"]').exists()).toBe(false);
        expect(repository.readPosition).toHaveBeenCalledWith('s1');
        // While the service runs no rehearsal can be started by mistake, although the screen is released for rehearsals.
        expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
    });

    it('leads from a song in a presentation by click to its next slide (choice b), and not from the last one', async () => {
        const { wrapper, repository } = setup({ catalog: catalog({ clickScreens: [{ id: 's1', name: 'Bühne' }] }), positions: { s1: position({ ...slides, songsheet: { source: 'agenda', eventId: 7 } }) } });
        await flushPromises();
        // The song is in the middle, below it the line to the next slide – no list of slides beside it.
        expect(wrapper.get('[data-testid="control-current"]').text()).toContain('Segenslied');
        expect(wrapper.find('[data-testid="control-slides"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="control-next-slide"]').text()).toBe('Nächste Folie: Segen ›');
        await wrapper.get('[data-testid="control-next-slide"]').trigger('click');
        await flushPromises();
        expect(repository.writeClick).toHaveBeenCalledWith(
            expect.objectContaining({ kind: 'click', screenId: 's1', playlistId: 'p1', actions: [expect.objectContaining({ seq: 1, do: 'goto', slideId: 'c' })], by: 'Max' }),
        );
    });

    it('says nothing about a failed tap once a later one is on its way, but does about the last one (Plan.md 161)', async () => {
        vi.spyOn(churchToolsPlayerData, 'agendaPosition').mockResolvedValue({ index: 1, set: true, switchMs: NOW.getTime() - 60_000, addSeconds: 0, offsetMs: 0 });
        const { wrapper, repository } = setup({ catalog: null });
        await flushPromises();
        let failFirst: (error: Error) => void = () => undefined;
        repository.writeControl.mockImplementationOnce(() => new Promise((_resolve, reject) => (failFirst = reject)));
        await wrapper.get('[data-testid="step-forward"]').trigger('click');
        await wrapper.get('[data-testid="step-back"]').trigger('click');
        expect(repository.writeControl).toHaveBeenCalledTimes(2);
        failFirst(new Error('weg'));
        await flushPromises();
        expect(wrapper.text()).not.toContain(t.control.notSaved);
        repository.writeControl.mockRejectedValueOnce(new Error('weg'));
        await wrapper.get('[data-testid="step-forward"]').trigger('click');
        await flushPromises();
        expect(wrapper.text()).toContain(t.control.notSaved);
    });

    it('shows no line to the next slide on the last slide or without slides', async () => {
        const last = setup({ catalog: catalog({ clickScreens: [{ id: 's1', name: 'Bühne' }] }), positions: { s1: position({ ...slides, slideId: 'c', number: 3, songsheet: { source: 'agenda', eventId: 7 } }) } });
        await flushPromises();
        expect(last.wrapper.find('[data-testid="control-next-slide"]').exists()).toBe(false);
        last.wrapper.unmount();
        const byTime = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'agenda', eventId: 7 } }) } });
        await flushPromises();
        expect(byTime.wrapper.find('[data-testid="control-next-slide"]').exists()).toBe(false);
    });

    it('shows the slides for a presentation at the click, never together with a song', async () => {
        const { wrapper } = setup({ catalog: catalog({ screens: [], clickScreens: [{ id: 's1', name: 'Bühne' }] }), positions: { s1: position(slides) } });
        await flushPromises();
        expect(wrapper.get('[data-testid="monitor-band"]').text()).toBe('Präsentation · Ablauf');
        expect(wrapper.get('[data-testid="slide-list"] [aria-current="true"]').text()).toBe('2Lieder');
        expect(wrapper.findAll('[data-testid="slide-list"] button')).toHaveLength(3);
        expect(wrapper.find('[data-testid="control-current"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="control-rehearsal"]').exists()).toBe(false);
        // No "Schwarz" on the phone (Plan.md 137 C).
        expect(wrapper.find('[data-testid="step-black"]').exists()).toBe(false);
        // Released for the click only: no rehearsal to start.
        expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
    });

    it('shows the song of the rehearsal for a songsheet of the rehearsal, with the chip of the rehearsal', async () => {
        const rehearsal = { until: '2026-11-26T18:11:00Z', by: 'Anna' };
        const { wrapper } = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) } });
        await flushPromises();
        expect(wrapper.get('[data-testid="monitor-chip"]').text()).toBe('Probe');
        expect(wrapper.get('[data-testid="monitor-band"]').text()).toBe('Probe bis 19:11 · AnnaÄndern');
        expect(wrapper.find('[data-testid="control-rehearsal"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="control-service"]').exists()).toBe(false);
    });

    it('steps the song of the rehearsal, names the next part on "Vor" and stays at the last one', async () => {
        const rehearsal = { kind: 'rehearsal', songId: 9, arrangementId: 4, section: 0, at: NOW.toISOString() };
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'rehearsal' } }) }, rehearsal });
        await flushPromises();
        expect(wrapper.get('[data-testid="rehearsal-song"]').text()).toContain('Strophe');
        expect(wrapper.get('[data-testid="step-hint"]').text()).toBe('Als Nächstes: Refrain');
        expect(wrapper.get('[data-testid="step-back"]').attributes('disabled')).toBeDefined();
        await wrapper.get('[data-testid="step-forward"]').trigger('click');
        await flushPromises();
        expect(repository.writeRehearsal).toHaveBeenCalledWith(expect.objectContaining({ songId: 9, arrangementId: 4, section: 1, by: 'Max' }));
        expect(wrapper.get('[data-testid="step-forward"]').attributes('disabled')).toBeDefined();
        // The hint stands in the card of the song, under the parts.
        expect(wrapper.get('[data-testid="rehearsal-song"] [data-testid="rehearsal-end-note"]').text()).toBe('Letzter Teil.');
        // Beside it "Lied beenden" stands in sight and ends the song without the search (user, 2026-11-27).
        await wrapper.get('[data-testid="rehearsal-end-last"]').trigger('click');
        await flushPromises();
        expect(repository.writeRehearsal).toHaveBeenLastCalledWith(expect.objectContaining({ ended: true, songId: 0 }));
        expect(wrapper.find('[data-testid="rehearsal-song"]').exists()).toBe(false);
    });

    it('ends the song of the rehearsal from the sheet of the search, and the page then offers the search again', async () => {
        const rehearsal = { kind: 'rehearsal', songId: 9, arrangementId: 4, section: 0, at: NOW.toISOString() };
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'rehearsal' } }) }, rehearsal });
        await flushPromises();
        await wrapper.get('[data-testid="rehearsal-other"]').trigger('click');
        await wrapper.get('[role="dialog"] [data-testid="rehearsal-end"]').trigger('click');
        await flushPromises();
        expect(repository.writeRehearsal).toHaveBeenCalledWith(expect.objectContaining({ ended: true, songId: 0 }));
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="rehearsal-song"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="rehearsal-other"]').text()).toBe('Lied wählen');
    });

    it('leaves the middle empty for the schedule, and says where the screen reports nothing', async () => {
        const { wrapper } = setup({ catalog: catalog({ screens: [{ id: 's1', name: 'Bühne' }, { id: 's2', name: 'Saal' }] }), positions: { s1: position() } });
        await flushPromises();
        expect(wrapper.get('[data-testid="monitor-band"]').text()).toContain('Zeitplan · Ablauf');
        // No line below: "Nichts zu schalten." confused more than it said (user, 2026-11-27).
        expect(wrapper.find('[data-testid="monitor-line"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="control-service"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="control-slides"]').exists()).toBe(false);
        await wrapper.get('[data-testid="monitor-switch"]').trigger('click');
        await wrapper.get('[data-testid="monitor-option-s2"]').trigger('click');
        await flushPromises();
        expect(wrapper.get('[data-testid="monitor-name"]').text()).toBe('Saal');
        expect(wrapper.get('[data-testid="monitor-silent"]').text()).toContain('meldet sich nicht');
        expect(wrapper.find('[data-testid="monitor-chip"]').exists()).toBe(false);
    });

    it('offers "Probe starten" for a screen released for rehearsals, and opens a sheet from below', async () => {
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position() } });
        await flushPromises();
        expect(wrapper.find('[data-testid="control-screen"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="monitor-rehearsal"]').text()).toBe('Probe starten');
        await wrapper.get('[data-testid="monitor-rehearsal"]').trigger('click');
        expect(wrapper.get('[role="dialog"] h2').text()).toBe('Probe auf „Bühne“');
        await wrapper.get('[data-testid="control-sheet-cancel"]').trigger('click');
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
        expect(repository.writeOverride).not.toHaveBeenCalled();
    });

    it('starts the rehearsal from the sheet: writes the override, closes the sheet and shows the rehearsal in the card at once', async () => {
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position() } });
        await flushPromises();
        await wrapper.get('[data-testid="monitor-rehearsal"]').trigger('click');
        await wrapper.get('[data-testid="rehearsal-sheet-start"]').trigger('click');
        await flushPromises();
        const doc = repository.writeOverride.mock.calls[0]![0] as { screenId: string; playlistId: string; until: string; at: string; by: string };
        expect(doc).toMatchObject({ kind: 'override', screenId: 's1', playlistId: 'p1', by: 'Max' });
        expect(Date.parse(doc.until) - Date.parse(doc.at)).toBe(2 * 3600_000);
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="monitor-chip"]').text()).toBe('Probe');
        expect(wrapper.get('[data-testid="monitor-band"]').classes()).toContain('tone-rehearsal');
        expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
        // Until the screen reports it, the card says that it switches (user, 2026-11-27: "es passiert nichts").
        expect(wrapper.get('[data-testid="monitor-transfer"]').text()).toBe('Wechselt zur Probe …');
    });

    describe('while an agenda runs in ChurchTools (user, 2027-01-01)', () => {
        const live = { index: 1, set: true, switchMs: NOW.getTime() - 60_000, addSeconds: 0, offsetMs: 0 };
        const agenda = () => vi.mocked(churchToolsPlayerData.agendaPosition);

        it.each([
            ['slides', slides],
            ['a schedule', {}],
        ])('offers no rehearsal, although the screen shows %s, and offers it again after the end', async (_, shown) => {
            agenda().mockResolvedValue(live);
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position(shown) } });
            await flushPromises();
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
            agenda().mockResolvedValue({ ...live, index: 3 });
            await vi.advanceTimersByTimeAsync(31_000);
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(true);
            wrapper.unmount();
        });

        it('refuses the start where the agenda began while the sheet was open, and says why', async () => {
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position() } });
            await flushPromises();
            await wrapper.get('[data-testid="monitor-rehearsal"]').trigger('click');
            agenda().mockResolvedValue(live);
            await wrapper.get('[data-testid="rehearsal-sheet-start"]').trigger('click');
            await flushPromises();
            expect(repository.writeOverride).not.toHaveBeenCalled();
            expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
            expect(wrapper.get('[data-testid="control-agenda-runs"]').text()).toContain('Gerade läuft ein Ablauf');
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
            wrapper.unmount();
        });

        it('lets a running rehearsal only be ended, not extended', async () => {
            const rehearsal = { until: '2026-11-26T09:52:00Z', by: 'Anna' };
            agenda().mockResolvedValue(live);
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) } });
            await flushPromises();
            // The question can be put away: the agenda may be of another room.
            await wrapper.get('[data-testid="control-agenda-close"]').trigger('click');
            expect(wrapper.find('[data-testid="control-agenda-ask"]').exists()).toBe(false);
            await wrapper.get('[data-testid="monitor-band"]').trigger('click');
            expect(wrapper.find('[data-testid="monitor-extend-1"]').exists()).toBe(false);
            expect(wrapper.get('[data-testid="monitor-agenda-runs"]').text()).toContain('Verlängern geht erst danach');
            await wrapper.get('[data-testid="monitor-end"]').trigger('click');
            await flushPromises();
            expect(repository.writeOverride).toHaveBeenCalledWith(expect.objectContaining({ ended: true }));
            wrapper.unmount();
        });

        it('refuses the extension where the agenda began while the sheet was open', async () => {
            const rehearsal = { until: '2026-11-26T09:52:00Z', by: 'Anna' };
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) } });
            await flushPromises();
            await wrapper.get('[data-testid="monitor-band"]').trigger('click');
            agenda().mockResolvedValue(live);
            await wrapper.get('[data-testid="monitor-extend-1"]').trigger('click');
            await flushPromises();
            expect(repository.writeOverride).not.toHaveBeenCalled();
            // The page asks instead, and a tap ends the rehearsal.
            await wrapper.get('[data-testid="control-agenda-end"]').trigger('click');
            await flushPromises();
            expect(repository.writeOverride).toHaveBeenCalledWith(expect.objectContaining({ ended: true }));
            expect(wrapper.find('[data-testid="control-agenda-ask"]').exists()).toBe(false);
            wrapper.unmount();
        });

        it('offers the rehearsal where the agendas cannot be read', async () => {
            vi.mocked(churchToolsPlayerData.agendaEvents).mockRejectedValue(new Error('403'));
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position() } });
            await flushPromises();
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(true);
            wrapper.unmount();
        });
    });

    it('keeps the sheet open and says so where the write fails', async () => {
        const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position() } });
        await flushPromises();
        repository.writeOverride.mockRejectedValueOnce(new Error('weg'));
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        await wrapper.get('[data-testid="monitor-rehearsal"]').trigger('click');
        await wrapper.get('[data-testid="rehearsal-sheet-start"]').trigger('click');
        await flushPromises();
        expect(wrapper.find('[role="dialog"]').exists()).toBe(true);
        expect(wrapper.get('[role="alert"]').text()).toContain('Nicht gespeichert');
        expect(wrapper.find('[data-testid="monitor-end"]').exists()).toBe(false);
    });

    describe('while a rehearsal runs', () => {
        const rehearsal = { until: '2026-11-26T09:52:00Z', by: 'Anna' };
        const running = (over: Partial<PositionDoc> = {}) => position({ rehearsal, songsheet: { source: 'rehearsal' }, ...over });

        it('says it once in the band – the word, the end and who started it – and opens a sheet with the three buttons, and no sentences that stay', async () => {
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: running() } });
            await flushPromises();
            expect(wrapper.get('[data-testid="monitor-chip"]').text()).toBe('Probe');
            expect(wrapper.get('[data-testid="monitor-band"]').text()).toBe('Probe bis 10:52 · AnnaÄndern');
            expect(wrapper.find('[data-testid="monitor-line"]').exists()).toBe(false);
            // Neither the sentence about the service (it stands in the sheet "Probe starten") nor the one about who follows stays in the card.
            expect(wrapper.find('[data-testid="monitor-rehearsal-note"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="monitor-note"]').exists()).toBe(false);
            expect(wrapper.text()).not.toContain('Ein Gottesdienst laut Zeitplan');
            expect(wrapper.text()).not.toContain('Alle Probenmonitore folgen');
            // The buttons wait in the sheet that the band opens.
            expect(wrapper.find('[data-testid="monitor-extend-1"]').exists()).toBe(false);
            await wrapper.get('[data-testid="monitor-band"]').trigger('click');
            expect(wrapper.get('[role="dialog"] h2').text()).toBe('Probe auf „Bühne“');
            expect(wrapper.get('[data-testid="monitor-extend-1"]').text()).toBe('+1 Std');
            expect(wrapper.get('[data-testid="monitor-extend-2"]').text()).toBe('+2 Std');
            expect(wrapper.get('[data-testid="monitor-end"]').text()).toBe('Beenden');
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="control-screen"]').exists()).toBe(false);
            // Nothing twice: the end of the rehearsal and its author stand in one place.
            expect(wrapper.text().match(/10:52/g)).toHaveLength(1);
            expect(wrapper.text().match(/Anna/g)).toHaveLength(1);
            expect(wrapper.find('[data-testid="monitor-transfer"]').exists()).toBe(false);
        });

        it('extends from the end that stands, for the presentation that runs, and shows the new end at once', async () => {
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: running({ playlistId: 'p1' }) } });
            await flushPromises();
            await wrapper.get('[data-testid="monitor-band"]').trigger('click');
            await wrapper.get('[data-testid="monitor-extend-2"]').trigger('click');
            await flushPromises();
            expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
            const doc = repository.writeOverride.mock.calls[0]![0] as { playlistId: string; until: string; by: string };
            expect(doc).toMatchObject({ playlistId: 'p1', until: '2026-11-26T11:52:00.000Z', by: 'Max' });
            expect(wrapper.get('[data-testid="monitor-chip"]').text()).toBe('Probe');
            expect(wrapper.get('[data-testid="monitor-band"]').classes()).toContain('tone-rehearsal');
            expect(wrapper.get('[data-testid="monitor-transfer"]').text()).toBe('Übernimmt die Zeit …');
        });

        it('ends the rehearsal and offers "Probe starten" again', async () => {
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: running() } });
            await flushPromises();
            await wrapper.get('[data-testid="monitor-band"]').trigger('click');
            await wrapper.get('[data-testid="monitor-end"]').trigger('click');
            await flushPromises();
            expect(repository.writeOverride.mock.calls[0]![0]).toMatchObject({ screenId: 's1', playlistId: '', ended: true, by: 'Max' });
            expect(wrapper.find('[data-testid="monitor-end"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(true);
            expect(wrapper.get('[data-testid="monitor-transfer"]').text()).toBe('Zurück zum Zeitplan …');
        });

        it('shows the song with its parts and "Lied wechseln", no "Schwarz" in the bar although the presentation is at the click', async () => {
            const song = { kind: 'rehearsal', songId: 9, arrangementId: 4, section: 0, at: NOW.toISOString() };
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: running(slides) }, rehearsal: song });
            await flushPromises();
            const card = wrapper.get('[data-testid="rehearsal-song"]');
            expect(card.get('[data-testid="song-title"]').text()).toBe('Lied');
            // Name and key in one row, the way to another song beside them, in words (user, 2026-12-30).
            expect(card.get('[data-testid="song-title"]').element.closest('header')!.querySelector('[data-testid="rehearsal-other"]')).not.toBeNull();
            expect(card.get('[data-testid="rehearsal-other"]').text()).toBe('Lied wechseln');
            // The parts are in the card, not squeezed out of it.
            expect(card.findAll('.part').map((b) => b.text())).toEqual(['Strophe', 'Refrain']);
            // One arrangement: no chips.
            expect(card.find('.arrangements').exists()).toBe(false);
            expect(wrapper.find('[data-testid="step-black"]').exists()).toBe(false);
            expect(wrapper.text()).not.toContain('Schwarz');
            expect(wrapper.find('[data-testid="slide-list"]').exists()).toBe(false);
            // "Lied beenden" is not on the page, but in the sheet of the search.
            expect(wrapper.find('[data-testid="rehearsal-end"]').exists()).toBe(false);
            await card.get('[data-testid="rehearsal-other"]').trigger('click');
            expect(wrapper.get('[role="dialog"] [data-testid="rehearsal-end"]').text()).toBe('Lied beenden');
        });

        it('opens the search of the song as a sheet, and a find closes it', async () => {
            vi.mocked(ctApi.searchSongs).mockResolvedValue([{ id: 9, name: 'Lied', arrangements: [{ id: 4, isDefault: true }] } as SongResponse]);
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: running() } });
            await flushPromises();
            expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
            await wrapper.get('[data-testid="rehearsal-other"]').trigger('click');
            expect(wrapper.get('[role="dialog"] h2').text()).toBe('Lied wählen');
            await wrapper.get('[data-testid="rehearsal-search"]').setValue('Lie');
            await vi.advanceTimersByTimeAsync(400);
            // Rolling the finds takes the focus from the field: the keyboard goes away (user, 2026-12-30).
            const blur = vi.spyOn(wrapper.get('[data-testid="rehearsal-search"]').element as HTMLInputElement, 'blur');
            await wrapper.get('[data-testid="rehearsal-results"]').trigger('touchmove');
            expect(blur).toHaveBeenCalled();
            await wrapper.get('[data-testid="rehearsal-results"] button').trigger('click');
            await flushPromises();
            expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
            expect(repository.writeRehearsal).toHaveBeenCalledWith(expect.objectContaining({ songId: 9, arrangementId: 4 }));
        });

        it('says that the screen shows no rehearsal sheet, instead of the song card', async () => {
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position({ rehearsal }) } });
            await flushPromises();
            expect(wrapper.get('[data-testid="monitor-no-sheet"]').text()).toBe('Der Bildschirm zeigt kein Probenblatt.');
            expect(wrapper.find('[data-testid="control-rehearsal"]').exists()).toBe(false);
        });
    });

    it('remembers the monitor chosen, and takes it again where it is still released', async () => {
        const two = catalog({ screens: [{ id: 's1', name: 'Bühne' }, { id: 's2', name: 'Saal' }] });
        const { wrapper } = setup({ catalog: two, positions: { s1: position(), s2: position({ screenId: 's2', playlistName: 'Saalschleife' }) } });
        await flushPromises();
        await wrapper.get('[data-testid="monitor-switch"]').trigger('click');
        await wrapper.get('[data-testid="monitor-option-s2"]').trigger('click');
        await flushPromises();
        expect(controlMemory.monitorId).toBe('s2');
        expect(wrapper.get('[data-testid="monitor-band"]').text()).toContain('Zeitplan · Saalschleife');
        wrapper.unmount();
        const again = setup({ catalog: two, positions: { s2: position({ screenId: 's2' }) } });
        await flushPromises();
        expect(again.wrapper.get('[data-testid="monitor-name"]').text()).toBe('Saal');
    });

    it('reads the position every 3 seconds, every second after an own click, and not while the page is hidden', async () => {
        const { wrapper, repository } = setup({ catalog: catalog({ screens: [], clickScreens: [{ id: 's1', name: 'Bühne' }] }), positions: { s1: position(slides) } });
        await flushPromises();
        expect(repository.readPosition).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(3100);
        expect(repository.readPosition).toHaveBeenCalledTimes(2);
        await wrapper.get('[data-testid="step-forward"]').trigger('click');
        await flushPromises();
        const before = repository.readPosition.mock.calls.length;
        await vi.advanceTimersByTimeAsync(3100);
        expect(repository.readPosition.mock.calls.length - before).toBe(3);
        const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        const stopped = repository.readPosition.mock.calls.length;
        await vi.advanceTimersByTimeAsync(10_000);
        expect(repository.readPosition.mock.calls.length).toBe(stopped);
        hidden.mockRestore();
        wrapper.unmount();
    });

    it('keeps the last position and says so when a reading fails', async () => {
        const { wrapper, repository } = setup({ catalog: catalog({ screens: [], clickScreens: [{ id: 's1', name: 'Bühne' }] }), positions: { s1: position(slides) } });
        await flushPromises();
        repository.readPosition.mockRejectedValueOnce(noAnswer);
        await vi.advanceTimersByTimeAsync(3100);
        expect(wrapper.get('[role="alert"]').text()).toContain('Keine Verbindung zu ChurchTools');
        expect(wrapper.get('[data-testid="slide-list"] [aria-current="true"]').text()).toBe('2Lieder');
    });

    describe('how often it asks (Plan.md 148)', () => {
        const live = { index: 1, set: true, switchMs: NOW.getTime() - 60_000, addSeconds: 0 };
        const choice = { eventId: 7, itemIndex: 1, section: 1, at: NOW.toISOString(), by: 'Anna' };
        const service = (over: Partial<PositionDoc> = {}) => position({ songsheet: { source: 'agenda', eventId: 7 }, live, choice: null, ...over });
        const agenda = () => vi.mocked(churchToolsPlayerData.agendaPosition);
        const limit = Object.assign(new Error('429'), { response: { status: 429 } });
        /** All readings of the page so far; the ones at the start are taken off by the difference. */
        const asked = (repository: ReturnType<typeof setup>['repository']) =>
            repository.readPosition.mock.calls.length + repository.readControls.mock.calls.length + repository.readRehearsal.mock.calls.length + agenda().mock.calls.length;
        async function perMinute(repository: ReturnType<typeof setup>['repository']): Promise<number> {
            const before = asked(repository);
            await vi.advanceTimersByTimeAsync(60_000);
            return asked(repository) - before;
        }
        beforeEach(() => agenda().mockResolvedValue({ ...live, offsetMs: 0 }));

        it('one value every 3 seconds where the screen reports agenda and choice: at most 25 a minute', async () => {
            const { repository, wrapper } = setup({ catalog: catalog(), positions: { s1: service() } });
            await flushPromises();
            expect(await perMinute(repository)).toBeLessThanOrEqual(25);
            wrapper.unmount();
        });

        it('the same in the rehearsal', async () => {
            const song = { kind: 'rehearsal' as const, songId: 9, arrangementId: 4, section: 0, at: NOW.toISOString() };
            const { repository, wrapper } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'rehearsal' }, song }) }, rehearsal: song });
            await flushPromises();
            expect(await perMinute(repository)).toBeLessThanOrEqual(25);
            wrapper.unmount();
        });

        it('takes agenda and choice from the screen, and a part of a colleague with the next reading', async () => {
            const positions = { s1: service() };
            const { wrapper, repository } = setup({ catalog: catalog(), positions });
            await flushPromises();
            expect(wrapper.get('.part.active').text()).toContain('Strophe 1');
            const own = repository.readControls.mock.calls.length;
            positions.s1 = service({ choice });
            await vi.advanceTimersByTimeAsync(3100);
            expect(wrapper.get('.part.active').text()).toContain('Refrain');
            expect(repository.readControls.mock.calls.length).toBe(own);
            wrapper.unmount();
        });

        it('takes a song and its end in the rehearsal from the screen', async () => {
            const song = { kind: 'rehearsal' as const, songId: 9, arrangementId: 4, section: 1, at: NOW.toISOString() };
            const positions: Record<string, PositionDoc> = { s1: position({ songsheet: { source: 'rehearsal' }, song: null }) };
            const { wrapper } = setup({ catalog: catalog(), positions });
            await flushPromises();
            positions.s1 = position({ songsheet: { source: 'rehearsal' }, song });
            await vi.advanceTimersByTimeAsync(3100);
            expect(wrapper.get('.part.active').text()).toContain('Refrain');
            positions.s1 = position({ songsheet: { source: 'rehearsal' }, song: { ...song, songId: 0, arrangementId: 0, section: 0, ended: true, at: new Date().toISOString() } });
            await vi.advanceTimersByTimeAsync(3100);
            expect(wrapper.find('[data-testid="rehearsal-song"]').exists()).toBe(false);
            wrapper.unmount();
        });

        it('reads itself where the screen reports nothing new (off, or an older version), and follows it again', async () => {
            const positions = { s1: service() };
            const { wrapper, repository } = setup({ catalog: catalog(), positions });
            repository.readControls.mockResolvedValue({ 7: choice } as never);
            await flushPromises();
            // The own reading knows a choice the screen has not reported.
            expect(wrapper.get('.part.active').text()).toContain('Refrain');
            const before = repository.readControls.mock.calls.length;
            await vi.advanceTimersByTimeAsync(20_000);
            expect(repository.readControls.mock.calls.length - before).toBe(5);
            expect(wrapper.get('.part.active').text()).toContain('Refrain');
            positions.s1 = service({ choice });
            await vi.advanceTimersByTimeAsync(8000);
            const caughtUp = repository.readControls.mock.calls.length;
            await vi.advanceTimersByTimeAsync(20_000);
            expect(repository.readControls.mock.calls.length - caughtUp).toBeLessThanOrEqual(1);
            wrapper.unmount();
        });

        it('keeps the own tap on show until the screen reports it', async () => {
            const positions = { s1: service() };
            const { wrapper, repository } = setup({ catalog: catalog(), positions });
            await flushPromises();
            await wrapper.get('[data-testid="step-forward"]').trigger('click');
            expect(wrapper.get('.part.active').text()).toContain('Refrain');
            await vi.advanceTimersByTimeAsync(5000);
            expect(wrapper.get('.part.active').text()).toContain('Refrain');
            expect(repository.writeControl).toHaveBeenCalledTimes(1);
            wrapper.unmount();
        });

        it('a phone that steers reads faster than one that reads along, where no screen reports', async () => {
            const { wrapper, repository } = setup({ catalog: null });
            await flushPromises();
            const reading = await perMinute(repository);
            expect(reading).toBeLessThanOrEqual(30);
            await wrapper.get('[data-testid="step-forward"]').trigger('click');
            expect(await perMinute(repository)).toBeGreaterThan(reading);
            wrapper.unmount();
        });

        it('after a 429 nobody asks for a minute; the one that steers is back first, and a tap is written all the same', async () => {
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: service() } });
            await flushPromises();
            await wrapper.get('[data-testid="step-forward"]').trigger('click');
            repository.readPosition.mockRejectedValueOnce(limit);
            await vi.advanceTimersByTimeAsync(1100);
            expect(wrapper.get('[data-testid="control-limited"]').text()).toContain('Pause');
            const before = asked(repository);
            await vi.advanceTimersByTimeAsync(58_000);
            expect(asked(repository)).toBe(before);
            await wrapper.get('[data-testid="step-back"]').trigger('click');
            expect(repository.writeControl).toHaveBeenCalledTimes(2);
            await vi.advanceTimersByTimeAsync(16_000);
            expect(asked(repository)).toBeGreaterThan(before);
            expect(wrapper.find('[data-testid="control-limited"]').exists()).toBe(false);
            wrapper.unmount();
        });

        it('one that reads along stands back half a minute longer after a 429', async () => {
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: service() } });
            await flushPromises();
            repository.readPosition.mockRejectedValueOnce(limit);
            await vi.advanceTimersByTimeAsync(3100);
            const before = asked(repository);
            await vi.advanceTimersByTimeAsync(86_000);
            expect(asked(repository)).toBe(before);
            await vi.advanceTimersByTimeAsync(18_000);
            expect(asked(repository)).toBeGreaterThan(before);
            wrapper.unmount();
        });

        it('asks nothing while the page is hidden, and at once when it is back', async () => {
            const { wrapper, repository } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'agenda', eventId: 7 } }) } });
            await flushPromises();
            const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
            document.dispatchEvent(new Event('visibilitychange'));
            expect(await perMinute(repository)).toBe(0);
            hidden.mockRestore();
            const before = asked(repository);
            document.dispatchEvent(new Event('visibilitychange'));
            await flushPromises();
            expect(asked(repository)).toBeGreaterThan(before);
            wrapper.unmount();
        });

        it('asks for no agenda long before the service', async () => {
            vi.setSystemTime(NOW.getTime() - 3 * 3600_000);
            const { wrapper } = setup({ catalog: null });
            await flushPromises();
            await vi.advanceTimersByTimeAsync(60_000);
            expect(agenda()).not.toHaveBeenCalled();
            wrapper.unmount();
        });

        it('tries again after half a minute where the events could not be read, not with every reading', async () => {
            vi.mocked(churchToolsPlayerData.agendaEvents).mockRejectedValueOnce(noAnswer);
            const { wrapper } = setup({ catalog: null });
            await flushPromises();
            expect(wrapper.get('[role="alert"]').text()).toContain('Keine Verbindung zu ChurchTools');
            await vi.advanceTimersByTimeAsync(20_000);
            expect(churchToolsPlayerData.agendaEvents).toHaveBeenCalledTimes(1);
            expect(wrapper.get('[role="alert"]').text()).toContain('Keine Verbindung zu ChurchTools');
            await vi.advanceTimersByTimeAsync(16_000);
            expect(wrapper.get('[data-testid="control-current"]').text()).toContain('Segenslied');
            wrapper.unmount();
        });
    });

    describe('with room for the text (Plan.md 148)', () => {
        const wideWindow = (matches: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('744px') && matches, addEventListener: () => undefined, removeEventListener: () => undefined }));
        const song = { kind: 'rehearsal', songId: 9, arrangementId: 4, section: 0, at: NOW.toISOString() };
        afterEach(() => vi.unstubAllGlobals());

        it('shows the text beside the tiles in the rehearsal, the title once, and it follows the part', async () => {
            wideWindow(true);
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            expect(wrapper.findAll('[data-testid="song-title"]')).toHaveLength(1);
            expect(wrapper.get('[data-testid="control-reader"] [data-testid="reader-chord"]').text()).toBe('C');
            await wrapper.get('[data-testid="step-forward"]').trigger('click');
            expect(wrapper.findAll('[data-testid="reader-part"]')[1]!.attributes('aria-current')).toBe('true');
            // The reading mode still shows the text alone.
            await wrapper.get('[data-testid="control-read"]').trigger('click');
            expect(wrapper.findAll('[data-testid="control-reader"]')).toHaveLength(1);
            expect(wrapper.find('[data-testid="rehearsal-song"]').exists()).toBe(false);
        });

        it('keeps the text in place when a colleague taps another part', async () => {
            wideWindow(true);
            const report = (section: number) => position({ songsheet: { source: 'rehearsal' }, song: { kind: 'rehearsal', songId: 9, arrangementId: 4, section, at: new Date().toISOString() } });
            const positions = { s1: report(0) };
            const { wrapper } = setup({ catalog: catalog(), positions });
            await vi.advanceTimersByTimeAsync(100);
            const text = wrapper.get('[data-testid="reader-scroller"]').element;
            const { loadArrangementSheet } = await import('../player/data');
            const loads = vi.mocked(loadArrangementSheet).mock.calls.length;
            await vi.advanceTimersByTimeAsync(1000);
            positions.s1 = report(1);
            await vi.advanceTimersByTimeAsync(3100);
            expect(wrapper.findAll('[data-testid="reader-part"]')[1]!.attributes('aria-current')).toBe('true');
            expect(wrapper.get('[data-testid="reader-scroller"]').element).toBe(text);
            expect(vi.mocked(loadArrangementSheet).mock.calls.length).toBe(loads);
            wrapper.unmount();
        });

        it('shows it in the service too, and not on a phone', async () => {
            wideWindow(true);
            const wide = setup({ catalog: null });
            await flushPromises();
            expect(wide.wrapper.find('[data-testid="control-reader"]').exists()).toBe(true);
            wide.wrapper.unmount();
            wideWindow(false);
            const phone = setup({ catalog: null });
            await flushPromises();
            expect(phone.wrapper.find('[data-testid="control-reader"]').exists()).toBe(false);
        });
    });

    describe('reading mode (Plan.md 138)', () => {
        const rehearsal = { until: '2026-11-26T09:52:00Z', by: 'Anna' };
        const song = { kind: 'rehearsal', songId: 9, arrangementId: 4, section: 0, at: NOW.toISOString() };

        it('offers the eye only where the middle shows a song, and switches with aria-pressed', async () => {
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position(slides) } });
            await flushPromises();
            expect(wrapper.find('[data-testid="control-read"]').exists()).toBe(false);
            wrapper.unmount();
            const running = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            const eye = running.wrapper.get('[data-testid="control-read"]');
            expect(eye.attributes('aria-label')).toBe('Lesemodus');
            expect(eye.attributes('aria-pressed')).toBe('false');
            await eye.trigger('click');
            expect(eye.attributes('aria-pressed')).toBe('true');
            await eye.trigger('click');
            expect(eye.attributes('aria-pressed')).toBe('false');
        });

        it('shows the parts with chords in the rehearsal and nothing that switches the screen', async () => {
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            await wrapper.get('[data-testid="control-read"]').trigger('click');
            expect(wrapper.findAll('[data-testid="reader-part"]')).toHaveLength(2);
            expect(wrapper.get('[data-testid="reader-chord"]').text()).toBe('C');
            expect(wrapper.find('[data-testid="rehearsal-song"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="rehearsal-other"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="step-forward"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="monitor-change"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="monitor-rehearsal"]').exists()).toBe(false);
            await wrapper.get('[data-testid="monitor-band"]').trigger('click');
            expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
        });

        it('shows the running song of the service without "Danach"', async () => {
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position({ songsheet: { source: 'agenda', eventId: 7 } }) } });
            await flushPromises();
            await wrapper.get('[data-testid="control-read"]').trigger('click');
            expect(wrapper.get('[data-testid="control-reader"]').text()).toContain('Segenslied');
            expect(wrapper.find('[data-testid="control-after"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="control-all"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="step-forward"]').exists()).toBe(false);
        });

        it('says so for a song without text', async () => {
            vi.mocked(await import('../player/data')).loadArrangementSheet.mockResolvedValueOnce({ sections: [] });
            const { wrapper } = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            await wrapper.get('[data-testid="control-read"]').trigger('click');
            expect(wrapper.get('[data-testid="reader-none"]').text()).toContain('Mitlesen');
        });

        it('remembers the mode on this device', async () => {
            const first = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            await first.wrapper.get('[data-testid="control-read"]').trigger('click');
            expect(localStorage.getItem('infoscreen-designer.control-reading')).toBe('1');
            first.wrapper.unmount();
            const again = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            expect(again.wrapper.get('[data-testid="control-read"]').attributes('aria-pressed')).toBe('true');
            expect(again.wrapper.find('[data-testid="control-reader"]').exists()).toBe(true);
        });

        it('turns the page light only while reading, and remembers it (Plan.md 139 C)', async () => {
            const first = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            const page = () => first.wrapper.get('[data-testid="control-page"]');
            expect(first.wrapper.find('[data-testid="reader-light"]').exists()).toBe(false);
            await first.wrapper.get('[data-testid="control-read"]').trigger('click');
            const sun = first.wrapper.get('[data-testid="reader-light"]');
            expect(sun.attributes('aria-label')).toBe('Hell lesen');
            await sun.trigger('click');
            expect(page().classes()).toContain('light');
            expect(first.wrapper.get('[data-testid="reader-light"]').attributes('aria-label')).toBe('Dunkel lesen');
            expect(localStorage.getItem('infoscreen-designer.control-reading-light')).toBe('1');
            // Leaving the reading mode, the stage is dark again – the choice stays for the next time.
            await first.wrapper.get('[data-testid="control-read"]').trigger('click');
            expect(page().classes()).not.toContain('light');
            expect(first.wrapper.find('[data-testid="reader-light"]').exists()).toBe(false);
            first.wrapper.unmount();
            localStorage.setItem('infoscreen-designer.control-reading', '1');
            const again = setup({ catalog: catalog(), positions: { s1: position({ rehearsal, songsheet: { source: 'rehearsal' } }) }, rehearsal: song });
            await flushPromises();
            expect(again.wrapper.get('[data-testid="control-page"]').classes()).toContain('light');
        });
    });
});
