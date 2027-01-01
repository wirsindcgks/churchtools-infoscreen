import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router';
import { answerQuestion, pendingQuestion } from '../../designer/useConfirm';
import { t } from '../../i18n/designer';
import { MemoryKv } from '../../store/memory-kv';
import { ScreenRepository } from '../../store/screen-repository';
import SetupView from '../SetupView.vue';

const admin = { value: true };
vi.mock('../../designer/administrator', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../designer/administrator')>()), isAdministrator: async () => admin.value }));
vi.mock('../../store/backend', () => ({ getRepository: async () => ({ repository: new ScreenRepository(new MemoryKv()), demo: true }) }));
vi.mock('@churchtools/churchtools-client', async (importOriginal) => ({ ...(await importOriginal<typeof import('@churchtools/churchtools-client')>()), churchtoolsClient: { get: async () => [] } }));
vi.mock('../../ct/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../ct/client')>()), instanceBaseUrl: () => 'http://localhost' }));
vi.mock('../../ct/api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../ct/api')>()),
    fetchCalendars: async () => [{ id: 1, name: 'Intern', color: '#000' }],
    fetchPublicCalendars: async () => [],
    fetchResourceMasterdata: async () => ({ resourceTypes: [], resources: [] }),
    fetchServiceGroups: async () => [],
}));
vi.mock('../../setup/load', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../setup/load')>()),
    loadGroups: async () => [],
    loadGroupPermissions: async () => undefined,
    loadGroupTypes: async () => [],
}));

const routes = [
    { path: '/', name: 'designer', component: defineComponent({ render: () => h('p', 'Start') }) },
    { path: '/ueber', name: 'about', component: defineComponent({ render: () => h('p', 'Über') }) },
    { path: '/einstellungen', name: 'setup', component: SetupView },
    ...Object.entries({ groups: 'gruppen', tv: 'fernseher', wiki: 'mediathek', services: 'dienste', rooms: 'raeume', calendars: 'kalender', people: 'personen', musicians: 'musiker' }).map(([page, path]) => ({
        path: `/einstellungen/${path}`,
        name: `setup-${page}`,
        component: SetupView,
    })),
];

let router: Router;
let wrapper: VueWrapper;
async function open(path: string): Promise<void> {
    router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(path);
    wrapper = mount(defineComponent({ render: () => h(RouterView) }), { global: { plugins: [router], stubs: { ModulePage: { template: '<div><slot /></div>' } } } });
    await flushPromises();
}
const find = (testid: string) => wrapper.find(`[data-testid="${testid}"]`);

beforeEach(() => {
    admin.value = true;
});
afterEach(() => wrapper.unmount());

describe('the shell of the settings (Plan.md 161 I)', () => {
    it('shows everyone but administrators only whose job it is, on every page', async () => {
        admin.value = false;
        await open('/einstellungen/gruppen');
        expect(find('setup-admins-only').exists()).toBe(true);
        expect(find('assistant').exists()).toBe(false);
        expect(find('settings-save').exists()).toBe(false);
        await router.push({ name: 'setup' });
        expect(find('setup-admins-only').exists()).toBe(true);
        expect(find('settings-card-groups').exists()).toBe(false);
    });

    it('asks before an unsaved choice goes, not between the settings pages', async () => {
        await open('/einstellungen/kalender');
        await vi.waitFor(() => expect(find('screen-calendar').exists()).toBe(true));
        await find('screen-calendar').setValue(true);
        expect(find('settings-save').attributes('disabled')).toBeUndefined();

        await router.push({ name: 'setup-rooms' });
        await router.push({ name: 'setup-calendars' });
        expect(pendingQuestion.value).toBeNull();
        expect((find('screen-calendar').element as HTMLInputElement).checked).toBe(true);

        const stay = router.push({ name: 'designer' });
        await flushPromises();
        expect(pendingQuestion.value?.message).toBe(t.editor.discardChanges);
        answerQuestion(false);
        await stay;
        expect(router.currentRoute.value.name).toBe('setup-calendars');

        const go = router.push({ name: 'designer' });
        await flushPromises();
        answerQuestion(true);
        await go;
        expect(router.currentRoute.value.name).toBe('designer');
    });
});
