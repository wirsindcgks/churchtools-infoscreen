import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, provide } from 'vue';
import { provideStageContext } from '../../player/context';
import { MemoryKv } from '../../store/memory-kv';
import { ScreenRepository } from '../../store/screen-repository';
import { useEditorStore } from '../editor-store';
import { createScreenBundle } from '../ops';
import { INSPECTOR_CONTEXT } from './context';
import { SECTION_GROUP } from './mode';
import SlideInspector from './SlideInspector.vue';

async function setup() {
    const repository = new ScreenRepository(new MemoryKv());
    const bundle = createScreenBundle({ name: 'Foyer', slug: 'foyer', orientation: 'landscape' });
    await repository.saveScreen(bundle, { expectedRevision: null, updatedBy: 'Anna' });
    const pinia = createPinia();
    setActivePinia(pinia);
    const editor = useEditorStore();
    editor.attach(repository);
    await editor.open(bundle.screen.defaultPlaylistId);
    const picked: string[] = [];
    const Host = defineComponent({
        setup() {
            provideStageContext({ now: new Date(), timeZone: 'Europe/Berlin', clockConfirmed: true, churchName: '', appointments: [], media: new Map() });
            provide(SECTION_GROUP, 'inspector');
            provide(INSPECTOR_CONTEXT, { pickImage: (kind) => picked.push(kind), calendars: [], groups: [], homepages: [], rooms: null });
            return () => h(SlideInspector);
        },
    });
    const wrapper = mount(Host, { global: { plugins: [pinia], stubs: { RouterLink: true } } });
    return { editor, wrapper, picked };
}

/** The value of the checked radio button in the group with this test id. */
function checked(wrapper: Awaited<ReturnType<typeof setup>>['wrapper'], testid: string): string | undefined {
    return wrapper.get(`[data-testid="${testid}"] input:checked`).attributes('value') ?? undefined;
}

describe('the inspector of the slide (Plan.md 79, B2)', () => {
    it('shows the duration with its unit and "Anzeigen" as a switch', async () => {
        const { editor, wrapper } = await setup();
        const duration = wrapper.get<HTMLInputElement>('[data-testid="duration-input"]');
        expect(duration.element.value).toBe(String(editor.slide!.durationSeconds));
        expect(wrapper.get('[data-testid="slide-inspector"] .unit').text()).toBe('s');
        const enabled = wrapper.get<HTMLInputElement>('[data-testid="slide-enabled"]');
        expect(enabled.attributes('role')).toBe('switch');
        expect(enabled.element.checked).toBe(true);
        await enabled.setValue(false);
        expect(editor.slide!.enabled).toBe(false);
    });

    it('takes a start and an end, says so folded, and hints at an end that is over or comes first (Plan.md 149 D1)', async () => {
        const { editor, wrapper } = await setup();
        const summary = () => wrapper.get('[data-testid="slide-inspector"]').text();
        const until = wrapper.get<HTMLInputElement>('[data-testid="slide-until"]');
        await until.setValue('2099-07-04T18:00');
        await until.trigger('change');
        expect(editor.slide!.showUntil).toBe('2099-07-04T18:00');
        expect(summary()).toContain('bis 04.07.2099, 18:00');
        expect(wrapper.find('[data-testid="slide-time-hint"]').exists()).toBe(false);
        const from = wrapper.get<HTMLInputElement>('[data-testid="slide-from"]');
        await from.setValue('2099-08-01T00:00');
        await from.trigger('change');
        expect(wrapper.get('[data-testid="slide-time-hint"]').text()).toContain('erscheint die Folie nie');
        editor.updateSlide({ showFrom: undefined, showUntil: '2020-01-01T00:00' });
        await flushPromises();
        expect(summary()).toContain('abgelaufen');
        await until.setValue('');
        await until.trigger('change');
        expect(editor.slide!.showUntil).toBeUndefined();
    });

    it('offers the background as one segment, "Farbe · Verlauf · Bild"', async () => {
        const { wrapper } = await setup();
        const group = wrapper.get('[data-testid="background-kind"]');
        expect(group.findAll('.segment-face').map((f) => f.text())).toEqual(['Farbe', 'Verlauf', 'Bild']);
        expect(checked(wrapper, 'background-kind')).toBe('solid');
        // The colour or gradient is edited below; the choice between the two is only in the segment.
        expect(wrapper.find('[data-testid="fill-kind"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="fill-color"]').exists()).toBe(true);
    });

    it('turns the colour into a gradient and back without losing the colour', async () => {
        const { editor, wrapper } = await setup();
        editor.updateSlide({ background: { kind: 'solid', color: '#123456' } });
        await wrapper.get('[data-testid="background-kind"] input[value="linear-gradient"]').setValue(true);
        expect(editor.slide!.background).toMatchObject({ kind: 'linear-gradient', stops: [{ color: '#123456' }, { color: '#000000' }] });
        await wrapper.get('[data-testid="background-kind"] input[value="solid"]').setValue(true);
        expect(editor.slide!.background).toEqual({ kind: 'solid', color: '#123456' });
    });

    it('"Bild" opens the library and leaves the fill alone until a picture is picked', async () => {
        const { editor, wrapper, picked } = await setup();
        editor.updateSlide({ background: { kind: 'solid', color: '#123456' } });
        await wrapper.get('[data-testid="background-kind"] input[value="media"]').setValue(true);
        expect(picked).toEqual(['background']);
        // Cancelled: the segment says "Bild" and the field waits for one, the slide still has its colour.
        expect(checked(wrapper, 'background-kind')).toBe('media');
        expect(wrapper.get('[data-testid="pick-background"]').text()).toBe('Bild wählen');
        expect(editor.slide!.background).toEqual({ kind: 'solid', color: '#123456' });
        await wrapper.get('[data-testid="background-kind"] input[value="solid"]').setValue(true);
        expect(editor.slide!.background).toEqual({ kind: 'solid', color: '#123456' });
        expect(wrapper.find('[data-testid="fill-color"]').exists()).toBe(true);
    });

    it('with a picture the field says "Bild tauschen"; "Farbe" then starts from black', async () => {
        const { editor, wrapper, picked } = await setup();
        editor.updateSlide({ background: { kind: 'media', mediaId: 'bild-1' } });
        await flushPromises();
        expect(checked(wrapper, 'background-kind')).toBe('media');
        const pick = wrapper.get('[data-testid="pick-background"]');
        expect(pick.text()).toBe('Bild tauschen');
        await pick.trigger('click');
        expect(picked).toEqual(['background']);
        await wrapper.get('[data-testid="background-kind"] input[value="solid"]').setValue(true);
        expect(editor.slide!.background).toEqual({ kind: 'solid', color: '#000000' });
    });

    it('switches the progress bar of the playlist on and off', async () => {
        const { editor, wrapper } = await setup();
        const toggle = wrapper.get<HTMLInputElement>('[data-testid="playlist-progress"]');
        expect(toggle.element.checked).toBe(false);
        await toggle.setValue(true);
        expect(editor.draft!.playlist.progress).toBe(true);
        await toggle.setValue(false);
        expect(editor.draft!.playlist.progress).toBeUndefined();
    });

    it('offers the form and the placement of the progress, and names them in the summary (Plan.md 109)', async () => {
        const { editor, wrapper } = await setup();
        await wrapper.get<HTMLInputElement>('[data-testid="playlist-progress"]').setValue(true);
        await wrapper.get('[data-testid="playlist-progress-style"] input[value="segments"]').setValue(true);
        expect(editor.draft!.playlist.progressStyle).toBe('segments');
        await wrapper.get('[data-testid="playlist-progress-placement"] input[value="edge"]').setValue(true);
        expect(wrapper.get('[data-testid="section-playlist"] summary').text()).toContain('· Fortschritt · Segmente · am Rand');
    });

    it('offers the advance, and greys out progress and explains the duration for "per Klick" (Plan.md 124 B)', async () => {
        const { editor, wrapper } = await setup();
        expect(wrapper.find('[data-testid="playlist-advance"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="duration-click-hint"]').exists()).toBe(false);
        await wrapper.get<HTMLInputElement>('[data-testid="playlist-progress"]').setValue(true);
        editor.setAdvance('click');
        await wrapper.vm.$nextTick();
        expect(wrapper.get<HTMLInputElement>('[data-testid="playlist-progress"]').element.disabled).toBe(true);
        expect(wrapper.find('[data-testid="advance-progress-hint"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="duration-click-hint"]').exists()).toBe(true);
        // The duration stays editable and keeps its value.
        expect(wrapper.get<HTMLInputElement>('[data-testid="duration-input"]').element.disabled).toBe(false);
        expect(wrapper.get('[data-testid="section-playlist"] summary').text()).toContain('per Klick');
        editor.setAdvance('time-click');
        await wrapper.vm.$nextTick();
        expect(wrapper.get<HTMLInputElement>('[data-testid="playlist-progress"]').element.disabled).toBe(false);
        expect(wrapper.find('[data-testid="advance-progress-hint"]').exists()).toBe(false);
    });

    it('puts the progress bar of the playlist into the section "Präsentation", not among the slide\'s settings (Plan.md 132 A)', async () => {
        const { wrapper } = await setup();
        expect(wrapper.find('[data-testid="section-progress"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="section-playlist"]').find('[data-testid="playlist-progress"]').exists()).toBe(true);
        expect(wrapper.get('[data-testid="section-playlist"] summary').text()).not.toContain('Fortschritt');
    });

    it('gathers name, display time and "Anzeigen" under a section "Folie" of their own, closed at first and in the group (Plan.md 133)', async () => {
        const { editor, wrapper } = await setup();
        const section = wrapper.get('[data-testid="section-slide"]');
        expect(section.attributes('open')).toBeUndefined();
        expect(section.attributes('name')).toBeDefined();
        for (const id of ['slide-name', 'duration-input', 'slide-enabled']) expect(section.find(`[data-testid="${id}"]`).exists()).toBe(true);
        editor.updateSlide({ enabled: false, durationSeconds: 12 });
        await flushPromises();
        await flushPromises();
        expect(wrapper.get('[data-testid="section-slide"] summary').text()).toContain('12 s · ausgeblendet');
    });

    it('says where the times of the playlist are set instead of a bare "Zeitplan" (Plan.md 98, D)', async () => {
        const { wrapper } = await setup();
        expect(wrapper.get('[data-testid="schedule-hint"]').text()).toContain('legt der Zeitplan des Bildschirms fest');
    });

    it('names the division in words and keeps the blocks where they are', async () => {
        const { editor, wrapper } = await setup();
        editor.addBlock('shape');
        const before = { ...editor.block! };
        const summary = () => wrapper.get('[data-testid="section-layout"] .summary-line').text();
        expect(summary()).toBe('Keine');
        await wrapper.get('[data-testid="layout-split"] input[value="halves"]').setValue(true);
        expect(editor.slide!.layout).toEqual({ split: 'halves', header: false, footer: false, gap: 'normal' });
        expect(summary()).toBe('Zwei Spalten');
        await wrapper.get('[data-testid="layout-header"]').setValue(true);
        expect(summary()).toBe('Zwei Spalten, mit Kopfzeile');
        await wrapper.get('[data-testid="layout-footer"]').setValue(true);
        await wrapper.get('[data-testid="layout-split"] input[value="narrow-wide"]').setValue(true);
        expect(summary()).toBe('Schmal und breit, mit Kopf- und Fußzeile');
        await wrapper.get('[data-testid="layout-split"] input[value="none"]').setValue(true);
        expect(summary()).toBe('Kopf- und Fußzeile');
        expect(editor.slide!.blocks[0]).toMatchObject({ x: before.x, y: before.y, width: before.width, height: before.height });
    });

    it('offers the gap only with areas and names it when it is not normal (Plan.md 92)', async () => {
        const { editor, wrapper } = await setup();
        const summary = () => wrapper.get('[data-testid="section-layout"] .summary-line').text();
        expect(wrapper.find('[data-testid="layout-gap"]').exists()).toBe(false);
        await wrapper.get('[data-testid="layout-split"] input[value="halves"]').setValue(true);
        await wrapper.get('[data-testid="layout-gap"] input[value="wide"]').setValue(true);
        expect(editor.slide!.layout).toEqual({ split: 'halves', header: false, footer: false, gap: 'wide' });
        expect(summary()).toBe('Zwei Spalten, Abstand weit');
        await wrapper.get('[data-testid="layout-gap"] input[value="none"]').setValue(true);
        expect(summary()).toBe('Zwei Spalten, ohne Abstand');
        await wrapper.get('[data-testid="layout-gap"] input[value="normal"]').setValue(true);
        expect(summary()).toBe('Zwei Spalten');
    });
});
