// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, SCHEMA_VERSION, type AlertDoc } from '../model/schema';
import { makeScreen } from '../model/testing';
import AlertCard from './AlertCard.vue';

const alert: AlertDoc = { schema: { ...SCHEMA_VERSION }, kind: 'alert', id: 'alert', title: 'Fällt aus', look: 'urgent', until: '2027-01-03T11:30', screenIds: ['screen-1', 'gone'], revision: 1, updatedBy: 'Anna', updatedAt: '2027-01-03T09:30:00Z' };

describe('the card of the running alert (Plan.md 160)', () => {
    it('says until when, who and where, and is gone when its time is up', async () => {
        const wrapper = mount(AlertCard, {
            props: { alert, theme: DEFAULT_THEME, timeZone: 'Europe/Berlin', now: new Date('2027-01-03T09:30:00Z'), screens: [makeScreen({ id: 'screen-1', name: 'Foyer' })] },
            global: { stubs: { AlertThumb: true } },
        });
        expect(wrapper.get('[data-testid="alert-card-until"]').text()).toBe('bis 11:30 Uhr, noch 60 Minuten');
        expect(wrapper.get('[data-testid="alert-card-sent"]').text()).toBe('Anna, 10:30');
        expect(wrapper.get('[data-testid="alert-card-screens"]').text()).toBe('Foyer');
        await wrapper.setProps({ now: new Date('2027-01-03T10:30:00Z') });
        expect(wrapper.find('[data-testid="alert-card"]').exists()).toBe(false);
    });
});
