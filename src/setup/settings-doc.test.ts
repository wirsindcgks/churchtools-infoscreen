import { describe, expect, it } from 'vitest';
import { readSettings } from '../model/read';
import { SCHEMA_VERSION, type SettingsDoc } from '../model/schema';
import { changedFields, releasedClickScreens, releasedRehearsalScreens, settingsToSave } from './settings-doc';

const stored: SettingsDoc = {
    schema: { major: 1, minor: 19 },
    id: 'settings',
    kind: 'settings',
    designerGroupId: 11,
    deviceGroupId: 12,
    createdGroupIds: [11, 12],
    createdWikiCategoryId: 5,
    allowedServiceIds: [3, 7],
};

describe('settingsToSave', () => {
    it('keeps the allowed services when the groups are saved', () => {
        const saved = settingsToSave(stored, { designerGroupId: 21, deviceGroupId: undefined, createdGroupIds: [21], createdWikiCategoryId: 5 });
        expect(saved).toMatchObject({ designerGroupId: 21, createdGroupIds: [21], createdWikiCategoryId: 5, allowedServiceIds: [3, 7] });
        expect(saved.deviceGroupId).toBeUndefined();
        expect(saved.schema).toEqual(SCHEMA_VERSION);
    });

    it('keeps the groups and the wiki category when the allowed services are saved', () => {
        const saved = settingsToSave(stored, { allowedServiceIds: [7] });
        expect(saved).toMatchObject({ designerGroupId: 11, deviceGroupId: 12, createdGroupIds: [11, 12], createdWikiCategoryId: 5, allowedServiceIds: [7] });
    });

    it('may save an empty allowance and starts from nothing', () => {
        expect(settingsToSave(stored, { allowedServiceIds: [] }).allowedServiceIds).toEqual([]);
        expect(settingsToSave(null, { allowedServiceIds: [3] })).toEqual({ schema: SCHEMA_VERSION, allowedServiceIds: [3] });
    });

    it('is a document readSettings accepts, without id and kind of its own', () => {
        const saved = settingsToSave(stored, { allowedServiceIds: [7] });
        expect(saved).not.toHaveProperty('id');
        expect(readSettings({ ...saved, id: 'settings', kind: 'settings' }).allowedServiceIds).toEqual([7]);
    });

    it('keeps the rest when the room types are saved, and reads them back (schema 1.35, Plan.md 86)', () => {
        const saved = settingsToSave(stored, { roomTypeIds: [3] });
        expect(saved).toMatchObject({ designerGroupId: 11, allowedServiceIds: [3, 7], roomTypeIds: [3] });
        expect(readSettings({ ...saved, id: 'settings', kind: 'settings' }).roomTypeIds).toEqual([3]);
        expect(readSettings({ ...stored }).roomTypeIds).toBeUndefined();
    });

    it('keeps the rest when the rehearsal release is saved, and the release when the rest is (schema 1.68, Plan.md 125 A)', () => {
        const saved = settingsToSave(stored, { rehearsalScreenIds: ['s1'], rehearsalPlaylistIds: ['p1', 'p2'] });
        expect(saved).toMatchObject({ designerGroupId: 11, allowedServiceIds: [3, 7], rehearsalScreenIds: ['s1'], rehearsalPlaylistIds: ['p1', 'p2'] });
        expect(readSettings({ ...saved, id: 'settings', kind: 'settings' }).rehearsalPlaylistIds).toEqual(['p1', 'p2']);
        const withRelease: SettingsDoc = { ...stored, rehearsalScreenIds: ['s1'], rehearsalPlaylistIds: ['p1'] };
        expect(settingsToSave(withRelease, { allowedServiceIds: [7] })).toMatchObject({ rehearsalScreenIds: ['s1'], rehearsalPlaylistIds: ['p1'] });
        expect(settingsToSave(withRelease, { rehearsalScreenIds: undefined }).rehearsalScreenIds).toBeUndefined();
        expect(readSettings({ ...stored }).rehearsalScreenIds).toBeUndefined();
    });

    it('keeps the rest when the click screens are saved, and the click screens when the rest is (schema 1.70, Plan.md 124 B)', () => {
        const saved = settingsToSave(stored, { clickScreenIds: ['s1'] });
        expect(saved).toMatchObject({ designerGroupId: 11, allowedServiceIds: [3, 7], clickScreenIds: ['s1'] });
        expect(readSettings({ ...saved, id: 'settings', kind: 'settings' }).clickScreenIds).toEqual(['s1']);
        const withClick: SettingsDoc = { ...stored, clickScreenIds: ['s1'] };
        expect(settingsToSave(withClick, { allowedServiceIds: [7] })).toMatchObject({ clickScreenIds: ['s1'] });
        expect(settingsToSave(withClick, { clickScreenIds: undefined }).clickScreenIds).toBeUndefined();
        expect(readSettings({ ...stored }).clickScreenIds).toBeUndefined();
    });

    it('reads the click screens only for screens that still exist (Plan.md 124 B)', () => {
        expect(releasedClickScreens({ clickScreenIds: ['a', 'gone', 'b'] }, [{ id: 'a' }, { id: 'b' }])).toEqual(['a', 'b']);
        expect(releasedClickScreens({}, [{ id: 'a' }])).toEqual([]);
        expect(releasedClickScreens(null, [{ id: 'a' }])).toEqual([]);
    });

    it('reads the rehearsal release only for screens that still exist (Plan.md 125 A)', () => {
        const settings = { rehearsalScreenIds: ['a', 'gone', 'b'] };
        expect(releasedRehearsalScreens(settings, [{ id: 'a' }, { id: 'b' }, { id: 'c' }])).toEqual(['a', 'b']);
        expect(releasedRehearsalScreens(settings, [])).toEqual([]);
        expect(releasedRehearsalScreens({}, [{ id: 'a' }])).toEqual([]);
        expect(releasedRehearsalScreens(null, [{ id: 'a' }])).toEqual([]);
    });
});

describe('changedFields', () => {
    it('leaves alone what another page saved since this one read the settings', () => {
        const before = { designerGroupId: 11, deviceGroupId: 12, musicianGroupId: undefined, createdGroupIds: [11, 12] };
        const current: SettingsDoc = { ...stored, musicianGroupId: 13, createdGroupIds: [11, 12, 13] };
        const changes = changedFields(before, { ...before, designerGroupId: 21 }, current);
        expect(changes).toEqual({ designerGroupId: 21 });
        expect(settingsToSave(current, changes)).toMatchObject({ designerGroupId: 21, musicianGroupId: 13, createdGroupIds: [11, 12, 13] });
    });

    it('adds and removes created groups on top of those stored now, and clears a field given up', () => {
        const current: SettingsDoc = { ...stored, createdGroupIds: [11, 12, 13] };
        expect(changedFields({ createdGroupIds: [11, 12] }, { createdGroupIds: [11, 12, 14] }, current)).toEqual({ createdGroupIds: [11, 12, 13, 14] });
        expect(changedFields({ createdGroupIds: [11, 12] }, { createdGroupIds: undefined }, current)).toEqual({ createdGroupIds: [13] });
        const changes = changedFields({ peopleGroupId: 5 }, { peopleGroupId: undefined }, current);
        expect(changes).toHaveProperty('peopleGroupId', undefined);
    });
});
