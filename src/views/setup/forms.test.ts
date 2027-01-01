import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, ref, type EffectScope } from 'vue';
import { answerQuestion, pendingQuestion } from '../../designer/useConfirm';
import { t } from '../../i18n/designer';
import type { SetupPage } from './setup-context';
import { useCalendarsForm } from './useCalendarsForm';
import { useGroupsForm } from './useGroupsForm';
import { useMusiciansForm } from './useMusiciansForm';
import { usePeopleForm } from './usePeopleForm';
import { useRoomsForm } from './useRoomsForm';
import { useServicesForm } from './useServicesForm';
import { useSetupCore } from './useSetupCore';

vi.mock('../../ct/api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../ct/api')>()),
    fetchServices: async () => [
        { id: 1, name: 'Predigt', serviceGroupId: 5 },
        { id: 2, name: 'Musik', serviceGroupId: 5 },
    ],
    fetchServiceGroups: async () => [{ id: 5, name: 'Gottesdienst', viewAll: true }],
    fetchResourceMasterdata: async () => ({
        resourceTypes: [
            { id: 1, name: 'resource.type.room', nameTranslated: 'Raum' },
            { id: 2, name: 'Fahrzeug' },
        ],
        resources: [
            { id: 10, name: 'Saal', resourceTypeId: 1 },
            { id: 11, name: 'Bus', resourceTypeId: 2 },
        ],
    }),
}));

const repository = {
    loadSettings: vi.fn(async () => null),
    saveSettings: vi.fn<(doc: Record<string, unknown>) => Promise<void>>(async () => undefined),
    listRehearsalPlaylists: vi.fn(async () => [{ id: 'p1', name: 'Probe' }]),
    writeRehearsalCatalog: vi.fn(async () => undefined),
};

let scope: EffectScope;
beforeEach(() => {
    scope = effectScope();
    vi.clearAllMocks();
});
afterEach(() => scope.stop());

function setup(page: SetupPage) {
    return scope.run(() => {
        const core = useSetupCore(computed(() => page));
        core.data.repository = repository as never;
        core.settingsLoaded.value = true;
        const checks = { check: vi.fn(async () => undefined), deviceHoldings: ref(null) };
        return { core, checks };
    })!;
}
/** What the last save handed to `saveSettings`. */
const saved = () => repository.saveSettings.mock.lastCall![0];

describe('the forms of the settings (Plan.md 161 I)', () => {
    it('groups: dirty, discard checks the changed side again, save writes the chosen groups', async () => {
        const { core, checks } = setup('groups');
        const form = useGroupsForm(core, checks);
        core.rememberFields();
        expect(form.dirty.value).toBe(false);
        form.choose('device', '7');
        expect(form.dirty.value).toBe(true);
        checks.check.mockClear();
        form.discard();
        expect(core.selected.device).toBeNull();
        expect(checks.check.mock.calls).toEqual([['device']]);

        form.choose('designer', '6');
        form.choose('device', '7');
        await form.save();
        expect(saved()).toMatchObject({ designerGroupId: 6, deviceGroupId: 7 });
        expect(form.dirty.value).toBe(false);
    });

    it('services: releasing asks first, save writes the sorted ids', async () => {
        const { core } = setup('services');
        const form = scope.run(() => useServicesForm(core))!;
        await form.loadServices();
        const box = { checked: true } as HTMLInputElement;

        const refused = form.toggleAllowedService(2, true, box);
        expect(pendingQuestion.value?.message).toBe(t.setup.services.confirm('Musik'));
        answerQuestion(false);
        await refused;
        expect(box.checked).toBe(false);
        expect(form.dirty.value).toBe(false);

        for (const id of [2, 1]) {
            const asked = form.toggleAllowedService(id, true, box);
            answerQuestion(true);
            await asked;
        }
        expect(form.dirty.value).toBe(true);
        form.discard();
        expect(form.draftServices.value).toEqual([]);

        const again = form.toggleAllowedService(2, true, box);
        answerQuestion(true);
        await again;
        await form.toggleAllowedService(1, false, box);
        expect(pendingQuestion.value).toBeNull();
        await form.save();
        expect(saved()).toMatchObject({ allowedServiceIds: [2] });
        expect(form.dirty.value).toBe(false);
    });

    it('rooms: starts with what counts, save writes the types and checks anew', async () => {
        const { core, checks } = setup('rooms');
        const form = scope.run(() => useRoomsForm(core, checks))!;
        await form.loadRoomTypes();
        expect(form.draftRoomTypes.value).toEqual([1]);
        form.toggleRoomType(2, true);
        expect(form.dirty.value).toBe(true);
        form.discard();
        expect(form.draftRoomTypes.value).toEqual([1]);

        form.toggleRoomType(2, true);
        await form.save();
        expect(saved()).toMatchObject({ roomTypeIds: [1, 2] });
        expect(core.data.rooms.map((r) => r.id).sort()).toEqual([10, 11]);
        expect(checks.check.mock.calls).toEqual([['designer'], ['device']]);
        expect(form.dirty.value).toBe(false);
    });

    it('calendars: only non-public ones can be released', async () => {
        const { core, checks } = setup('calendars');
        const form = scope.run(() => useCalendarsForm(core, checks))!;
        const calendars = [1, 2, 3].map((id) => ({ id, name: `K${id}`, color: '#000' }));
        form.read(calendars, [1], { screenCalendarIds: [1, 3] } as never);
        expect(form.internalCalendars.value!.map((c) => c.id)).toEqual([2, 3]);
        expect(form.draftCalendars.value).toEqual([3]);
        form.toggleReleasedCalendar(2, true);
        expect(form.dirty.value).toBe(true);
        form.discard();
        expect(form.dirty.value).toBe(false);

        form.toggleReleasedCalendar(2, true);
        await form.save();
        expect(saved()).toMatchObject({ screenCalendarIds: [2, 3] });
        expect(form.dirty.value).toBe(false);
    });

    it('people: groups and fields, and releasing fields asks first', async () => {
        const { core, checks } = setup('people');
        const form = scope.run(() => usePeopleForm(core, checks))!;
        core.groups.value = [{ id: 42, name: 'Jugendkreis' }, { id: 44, name: 'Chor' }] as never;
        core.personFieldInfo.value = [{ key: 'email', name: 'E-Mail', secLevel: 1, isActive: true }] as never;
        core.securityLevels.value = [{ id: 1, name: 'Stufe 1' }];
        form.read(core.groups.value, null);

        form.releasePeopleGroup(44);
        expect(form.dirty.value).toBe(true);
        // Without a new field nothing is asked.
        await expect(form.confirmSave()).resolves.toBe(true);
        expect(pendingQuestion.value).toBeNull();
        form.discard();
        expect(form.dirty.value).toBe(false);

        form.releasePeopleGroup(44);
        form.togglePersonField('email', true);
        const refused = form.confirmSave();
        expect(pendingQuestion.value?.message).toBe(t.setup.personFields.confirm('E-Mail', '?'));
        answerQuestion(false);
        await expect(refused).resolves.toBe(false);

        await form.save();
        expect(saved()).toMatchObject({ peopleGroupIds: [44], personFields: ['email'], personFieldKeys: ['email'] });
        expect(form.dirty.value).toBe(false);
        expect(form.rightsNotice.value).toBeNull();
    });

    it('musicians: band groups wait for the group, screens and presentations are saved with their names', async () => {
        const { core, checks } = setup('musicians');
        const form = scope.run(() => useMusiciansForm(core, checks))!;
        core.groups.value = [{ id: 65, name: 'Band' }] as never;
        core.screens.value = [{ id: 's1', name: 'Bühne' }] as never;
        form.read(core.groups.value, core.screens.value, null);
        form.addBandGroup(65);
        expect(form.dirty.value).toBe(false);

        core.musicianGroupId.value = 64;
        core.hasControlCategory.value = true;
        expect(form.dirty.value).toBe(true);
        form.discard();
        expect(form.draftMusicianSources.value).toEqual([]);

        form.addBandGroup(65);
        form.draftRehearsalScreens.value = form.toggled(form.draftRehearsalScreens.value, 's1', true);
        await form.save();
        await flushPromises();
        expect(repository.writeRehearsalCatalog).toHaveBeenCalledWith(expect.objectContaining({ screens: [{ id: 's1', name: 'Bühne' }], playlists: [], clickScreens: [] }));
        expect(repository.saveSettings.mock.calls[0]![0]).toMatchObject({ musicianSourceGroupIds: [65] });
        expect(saved()).toMatchObject({ rehearsalScreenIds: ['s1'] });
        expect(form.dirty.value).toBe(false);
    });
});
