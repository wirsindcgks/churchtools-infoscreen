import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { computed, reactive, ref } from 'vue';
import { t } from '../../i18n/designer';
import { SETUP_KEY } from './setup-context';
import SetupOverview from './SetupOverview.vue';
import { useCalendarsForm } from './useCalendarsForm';
import { useRoomsForm } from './useRoomsForm';
import { useServicesForm } from './useServicesForm';
import { useSetupCore } from './useSetupCore';

it('marks each card with how things stand (Plan.md 161 I)', async () => {
    const core = useSetupCore(computed(() => 'overview' as const));
    const checks = { checks: reactive({ designer: null, device: null }), busy: reactive({ designer: false, device: false }), check: async () => undefined };
    const forms = {
        services: useServicesForm(core),
        rooms: useRoomsForm(core, checks),
        calendars: useCalendarsForm(core, checks),
    };
    const wrapper = mount(SetupOverview, { global: { provide: { [SETUP_KEY as symbol]: { core, checks, forms } }, stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    const mark = (key: string) => wrapper.find(`[data-testid="settings-status-${key}"]`);
    const word = t.setup.overview.status;
    // Nothing is known yet: no mark that would jump.
    expect(wrapper.findAll('[data-testid^="settings-status-"]')).toHaveLength(0);

    core.settingsLoaded.value = true;
    forms.calendars.read([{ id: 1, name: 'Intern', color: '#000' }], [], null);
    core.masterdata.value = { resourceTypes: [{ id: 1, name: 'resource.type.room', nameTranslated: 'Raum' }], resources: [{ id: 10, name: 'Saal', resourceTypeId: 1 }] } as never;
    forms.rooms.roomTypesKnown.value = true;
    await wrapper.vm.$nextTick();
    expect(mark('groups').text()).toBe(word.notSet);
    expect(mark('services').text()).toBe(word.noneReleased);
    expect(mark('rooms').text()).toBe('Raum');
    expect(mark('calendars').text()).toBe(word.noneReleased);
    expect(mark('people').text()).toBe(word.noneReleased);
    expect(mark('musicians').exists()).toBe(false);

    forms.services.allowedServices.value = [1, 2];
    core.releasedCalendars.value = [1];
    core.releasedPeopleGroups.value = [42];
    core.musicianGroupId.value = 64;
    core.musicianSourceGroupIds.value = [65];
    Object.assign(core.selected, { designer: 61, device: 62 });
    Object.assign(checks.checks, { designer: ref([{ level: 'ok' }]).value, device: [{ level: 'warn' }] });
    await wrapper.vm.$nextTick();
    expect(mark('groups').text()).toBe(word.toCheck(1));
    expect(mark('services').text()).toBe(word.released(2));
    expect(mark('calendars').text()).toBe(word.released(1));
    expect(mark('people').text()).toBe(word.released(1));
    expect(mark('musicians').text()).toBe(word.bands(1));
});
