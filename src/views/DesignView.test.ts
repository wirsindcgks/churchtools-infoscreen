import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import { t } from '../i18n/designer';
import { MemoryKv } from '../store/memory-kv';
import { ScreenRepository } from '../store/screen-repository';
import DesignView from './DesignView.vue';

const repository = new ScreenRepository(new MemoryKv());
vi.mock('../store/backend', () => ({ getRepository: async () => ({ repository, demo: false }) }));
vi.mock('vue-router', async (importOriginal) => ({ ...(await importOriginal<typeof import('vue-router')>()), onBeforeRouteLeave: () => undefined }));
vi.mock('../ct/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../ct/client')>()), currentPerson: async () => ({ id: 1 }), displayName: () => 'Max' }));
afterEach(() => vi.unstubAllGlobals());

it('keeps what is changed while the design is being saved as unsaved (Plan.md 161)', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
    const wrapper = mount(DesignView, { shallow: true, global: { renderStubDefaultSlot: true, stubs: { RouterLink: true, PaletteScope: false, InspectorSection: false, ModulePage: false, PageHeader: false } } });
    await flushPromises();
    const button = (label: string) => wrapper.findAll('button').find((b) => b.text() === label);
    await vi.waitFor(() => expect(button(t.design.palette.add)).toBeTruthy());
    await button(t.design.palette.add)!.trigger('click');
    const save = repository.saveTheme.bind(repository);
    let goOn: () => void = () => undefined;
    vi.spyOn(repository, 'saveTheme').mockImplementationOnce(async (...args) => {
        await new Promise<void>((resolve) => (goOn = resolve));
        return save(...args);
    });
    await button(t.common.save)!.trigger('click');
    await button(t.design.palette.add)!.trigger('click');
    goOn();
    await flushPromises();
    expect((await repository.loadTheme())!.palette).toHaveLength(1);
    expect(button(t.common.save)!.attributes('disabled')).toBeUndefined();
});
