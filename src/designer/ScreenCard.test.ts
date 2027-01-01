import { mount, RouterLinkStub } from '@vue/test-utils';
import { defineComponent, h, reactive } from 'vue';
import { describe, expect, it } from 'vitest';
import { makeScreen } from '../model/testing';
import { provideStageContext, type StageContext } from '../player/context';
import type { ScreenOverview } from '../store/screen-repository';
import type { AliveState } from './alive';
import type { Running } from './running';
import { SCHEMA_VERSION, type AlertDoc } from '../model/schema';
import type { Arrival } from './alert-arrival';
import ScreenCard from './ScreenCard.vue';

const overview: ScreenOverview = {
    screen: makeScreen(),
    firstSlide: null,
    slideCount: 0,
    media: [],
    playlistName: null,
    playlists: {},
};

function card(alive?: AliveState | null, running?: Running, shown: ScreenOverview = overview, alert?: AlertDoc, arrival?: Arrival | null) {
    const context = reactive<StageContext>({
        now: new Date('2026-10-04T08:00:00Z'),
        timeZone: 'Europe/Berlin',
        clockConfirmed: true,
        churchName: '',
        appointments: [],
        media: new Map(),
    });
    const Host = defineComponent({
        setup() {
            provideStageContext(context);
            return () => h(ScreenCard, { overview: shown, alive, running, alert, arrival });
        },
    });
    return mount(Host, { global: { stubs: { RouterLink: RouterLinkStub, SlideThumb: true, AlertThumb: true } } });
}

// The line of the sign of life on a screen tile (Plan.md 59).
describe('ScreenCard – sign of life', () => {
    it('has no line without one – not for a category nobody may see, not after a failed load', () => {
        expect(card(null).find('[data-testid="screen-alive"]').exists()).toBe(false);
        expect(card(undefined).find('[data-testid="screen-alive"]').exists()).toBe(false);
    });

    it('shows the words and the tooltip, and carries the state in the markup', () => {
        const line = card({ kind: 'offline', text: 'nicht online seit 05.10.2026, 14:32', title: 'Letztes Lebenszeichen …' }).get(
            '[data-testid="screen-alive"]',
        );
        expect(line.text()).toBe('nicht online seit 05.10.2026, 14:32');
        expect(line.attributes('data-tip')).toBe('Letztes Lebenszeichen …');
        expect(line.attributes('data-alive')).toBe('offline');
        expect(line.find('.alive-dot').attributes('aria-hidden')).toBe('true');
    });
});

// Software under "online", the state of the presentation with the presentation (Plan.md 111).
describe('ScreenCard – software and state', () => {
    const detailed: AliveState = {
        kind: 'online',
        text: 'online',
        title: '',
        software: { text: 'Player 0.48.1, installiert 0.48.2', title: '', notice: true },
        content: { text: 'Stand 05.10.2026, 12:00', title: '', notice: false },
    };

    it('shows both lines, the deviation as a hint, the state next to the presentation', () => {
        const wrapper = card(detailed);
        const software = wrapper.get('[data-testid="screen-alive-software"]');
        expect(software.text()).toBe('Player 0.48.1, installiert 0.48.2');
        expect(software.classes()).toContain('is-notice');
        const content = wrapper.get('[data-testid="screen-alive-content"]');
        expect(content.text()).toBe('Stand 05.10.2026, 12:00');
        expect(content.classes()).not.toContain('is-notice');
        expect(content.classes()).not.toContain('is-muted');
        expect(wrapper.get('[data-testid="screen-playlist"]').element.nextElementSibling).toBe(content.element);
    });

    it('has no software line for the installed player', () => {
        expect(card({ ...detailed, software: undefined }).find('[data-testid="screen-alive-software"]').exists()).toBe(false);
    });

    it('shows a wrong clock as a hint, and no line while it is right (Plan.md 149)', () => {
        const line = card({ ...detailed, clock: { text: 'Uhr des Geräts geht 5 Minuten nach', title: 'Uhrzeit prüfen', notice: true } }).get('[data-testid="screen-alive-clock"]');
        expect(line.text()).toBe('Uhr des Geräts geht 5 Minuten nach');
        expect(line.classes()).toContain('is-notice');
        expect(card(detailed).find('[data-testid="screen-alive-clock"]').exists()).toBe(false);
    });

    it('shows failing blocks as a hint (Plan.md 149)', () => {
        const line = card({ ...detailed, faults: { text: 'Fehler im Baustein „Uhr“', title: 'Baustein prüfen', notice: true } }).get('[data-testid="screen-alive-faults"]');
        expect(line.text()).toBe('Fehler im Baustein „Uhr“');
        expect(card(detailed).find('[data-testid="screen-alive-faults"]').exists()).toBe(false);
        const rights = card({ ...detailed, rights: { text: 'Rechte fehlen', title: 'x', notice: true } }).get('[data-testid="screen-alive-rights"]');
        expect(rights.classes()).toContain('is-notice');
        expect(card(detailed).find('[data-testid="screen-alive-rights"]').exists()).toBe(false);
    });

    it('dims them while the screen is offline, with the tooltip', () => {
        const wrapper = card({
            ...detailed,
            kind: 'offline',
            content: { text: 'Stand 05.10.2026, 12:00', title: 'Zuletzt gemeldet', notice: false },
        });
        const content = wrapper.get('[data-testid="screen-alive-content"]');
        expect(content.classes()).toContain('is-muted');
        expect(content.attributes('data-tip')).toBe('Zuletzt gemeldet');
    });

    it('has no lines for a screen that never reported, or without a sign of life', () => {
        expect(card({ kind: 'never', text: 'noch nie abgerufen', title: '' }).find('[data-testid="screen-alive-software"]').exists()).toBe(false);
        expect(card(null).find('[data-testid="screen-alive-content"]').exists()).toBe(false);
    });
});


// An override by the musicians from the phone (Plan.md 125 D).
describe('ScreenCard – rehearsal', () => {
    const withProbe: ScreenOverview = {
        ...overview,
        playlists: { probe: { id: 'probe', name: 'Bandprobe', firstSlide: null, slideCount: 3, editedAt: null } },
        rehearsalPlaylistIds: ['probe'],
    };
    const override = { kind: 'override' as const, screenId: 'screen-1', playlistId: 'probe', at: '2026-10-04T07:30:00Z', until: '2026-10-04T10:30:00Z' };

    it('says what, until when and by whom', () => {
        const line = card(null, { ruleIndex: -1, playlistId: 'probe', override: { ...override, by: 'Max' } }, withProbe).get('[data-testid="screen-playlist"]');
        expect(line.text()).toBe('Probe: Bandprobe bis 12:30, von Max');
        expect(line.attributes('data-tip')).toContain('3 Folien');
    });

    it('ends where the player ends: at most four hours after the choice', () => {
        const long = { ...override, until: '2026-10-04T20:00:00Z' };
        expect(card(null, { ruleIndex: -1, playlistId: 'probe', override: long }, withProbe).get('[data-testid="screen-rehearsal"]').text()).toBe(
            'Probe: Bandprobe bis 13:30',
        );
    });

    it('leaves the name out where the phone sent none, and has no line without an override', () => {
        expect(card(null, { ruleIndex: -1, playlistId: 'probe', override }, withProbe).get('[data-testid="screen-rehearsal"]').text()).toBe(
            'Probe: Bandprobe bis 12:30',
        );
        expect(card(null, { ruleIndex: -1, playlistId: 'probe' }, withProbe).find('[data-testid="screen-rehearsal"]').exists()).toBe(false);
    });
});

// The immediate alert on the tile (Plan.md 160).
describe('ScreenCard – alert', () => {
    const alert: AlertDoc = { schema: { ...SCHEMA_VERSION }, kind: 'alert', id: 'alert', title: 'Fällt aus', look: 'urgent', until: '2026-10-04T11:30', screenIds: ['screen-1'], revision: 1, updatedBy: 'Anna', updatedAt: '2026-10-04T07:55:00Z' };
    it.each([
        [null, 'Sofortmeldung bis 11:30', true],
        ['arrived', 'Sofortmeldung bis 11:30', true],
        ['unknown', 'Sofortmeldung bis 11:30', true],
        ['pending', 'Sofortmeldung wird übertragen', false],
        ['offline', 'Sofortmeldung nicht angekommen', false],
        ['missing', 'Sofortmeldung nicht angekommen', false],
    ] as const)('%s: says „%s“', (arrival, text, covered) => {
        const wrapper = card(null, undefined, overview, alert, arrival);
        expect(wrapper.get('[data-testid="screen-alert"]').text()).toBe(text);
        expect(wrapper.find('alert-thumb-stub').exists()).toBe(covered);
        expect(wrapper.find('slide-thumb-stub').exists()).toBe(!covered);
    });
});
