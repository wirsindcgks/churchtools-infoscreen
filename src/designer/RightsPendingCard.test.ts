import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

const route = reactive<{ name: string }>({ name: 'designer' });
vi.mock('vue-router', () => ({ useRoute: () => route, RouterLink: { props: ['to'], template: '<a :data-to="to.name"><slot /></a>' } }));

import { rightsPending, rightsSnoozed, setRightsPending } from '../setup/pending';
import { administrator } from './administrator';
import RightsPendingCard from './RightsPendingCard.vue';

const CARD = '[data-testid="rights-card"]';

describe('RightsPendingCard (Plan.md 146)', () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.sessionStorage.clear();
        route.name = 'designer';
        administrator.value = true;
        rightsPending.value = true;
        rightsSnoozed.value = false;
    });

    it('leads an administrator to the page with the button', () => {
        const card = mount(RightsPendingCard).get(CARD);
        expect(card.get('[data-testid="rights-card-open"]').attributes('data-to')).toBe('setup-groups');
    });

    it('stays away from everyone else, when nothing is open, and in the settings', async () => {
        const wrapper = mount(RightsPendingCard);
        administrator.value = false;
        await wrapper.vm.$nextTick();
        expect(wrapper.find(CARD).exists()).toBe(false);
        administrator.value = true;
        rightsPending.value = false;
        await wrapper.vm.$nextTick();
        expect(wrapper.find(CARD).exists()).toBe(false);
        rightsPending.value = true;
        route.name = 'setup-rooms';
        await wrapper.vm.$nextTick();
        expect(wrapper.find(CARD).exists()).toBe(false);
    });

    it('rests after „Später" and comes back once something new is open', async () => {
        const wrapper = mount(RightsPendingCard);
        await wrapper.get('[data-testid="rights-card-later"]').trigger('click');
        expect(wrapper.find(CARD).exists()).toBe(false);
        expect(rightsPending.value).toBe(true);
        setRightsPending(false);
        setRightsPending(true);
        await wrapper.vm.$nextTick();
        expect(wrapper.find(CARD).exists()).toBe(true);
    });
});
