import { computed, reactive, ref } from 'vue';
import { useConfirm } from '../../designer/useConfirm';
import { offeredPersonFields } from '../../groups/person-fields';
import { t } from '../../i18n/designer';
import { LEGACY_PERSON_FIELD_KEYS, type SettingsDoc } from '../../model/schema';
import { devicesPersonReach } from '../../setup/checks';
import { loadGroupRights, loadGroups, type GroupSummary } from '../../setup/load';
import {
    applyPeopleRelease,
    completePeople,
    GROUP_NAMES,
    orphanPeopleGroup,
    planProvisioning,
    provisionPeople,
    type GroupSpec,
} from '../../setup/provision';
import { RELEASED_GROUPS_MAX, sameIds, sortedIds } from './lists';
import type { SettingsForm } from './setup-context';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';

/**
 * The page „Personen auf Bildschirmen" (Plan.md 112): the released groups and person fields, and the group of the infoscreen's
 * own, which is made on request.
 */
export function usePeopleForm(core: SetupCore, { check, deviceHoldings }: Pick<SetupChecks, 'check' | 'deviceHoldings'>) {
    const { data, demo, settingsLoaded, groups, selected, createdGroupIds, createdTypeId, chosenTypeId, typeName, groupName, peopleGroupId, peopleDeviceIds, orphanPeopleId, assistant, releasedPeopleGroups, releasedPersonFields, personFieldInfo, securityLevels, personFieldName, computePlan, planInput, persistSettings, explain, explainSave, lockAwareApi } = core;
    const { confirm } = useConfirm();

    /** What the last „Eigene Gruppe" run reported – kept apart, so the page „Personen auf Bildschirmen" does not repeat an assistant run of the other page. */
    const peopleOwn = reactive({ ran: false, log: [] as string[], error: null as string | null });
    function keepPeopleOwn(): void {
        peopleOwn.ran = true;
        peopleOwn.log = [...assistant.log];
        peopleOwn.error = assistant.error;
    }

    /**
     * The choice of existing groups on the page until „Speichern". The groups of the assistant itself are no candidates: the device
     * group and the people group are its own.
     */
    const draftPeopleGroups = ref<number[]>([]);
    /** The groups that can still be released: not the assistant's own, not released yet. */
    const releasableGroups = computed(() =>
        groups.value.filter((g) => !createdGroupIds.value.includes(g.id) && g.id !== peopleGroupId.value && !draftPeopleGroups.value.includes(g.id)),
    );
    function releasePeopleGroup(value: string | number): void {
        const id = Number(value);
        if (!Number.isInteger(id) || draftPeopleGroups.value.includes(id) || draftPeopleGroups.value.length >= RELEASED_GROUPS_MAX) return;
        draftPeopleGroups.value = [...draftPeopleGroups.value, id];
    }
    function withdrawPeopleGroup(id: number): void {
        draftPeopleGroups.value = draftPeopleGroups.value.filter((g) => g !== id);
    }

    /**
     * The choice of person fields on the page until „Speichern" (Plan.md 112, Stück 3). Listed is every field `offeredPersonFields`
     * names (Plan.md 115); it can be ticked if it lies in a security level the devices see (G73) – the administrator gives that
     * level in ChurchTools, the assistant does not.
     */
    const draftPersonFields = ref<string[]>([]);
    /** A level id (number), `null`: the devices see none, `undefined`: not known yet. */
    const deviceReach = computed(() =>
        deviceHoldings.value === null
            ? undefined
            : devicesPersonReach(
                  deviceHoldings.value,
                  [...(peopleGroupId.value === null ? [] : [peopleGroupId.value]), ...releasedPeopleGroups.value],
                  securityLevels.value?.map((l) => l.id) ?? null,
              ),
    );
    const levelName = (id: number): string =>
        id === Number.POSITIVE_INFINITY ? t.setup.checks.levelAll : (securityLevels.value?.find((l) => l.id === id)?.name ?? t.setup.checks.levelFallback(id));

    /** Most person fields a release holds – the schema's limit (`SettingsDoc.personFields`); further boxes stay off. */
    const PERSON_FIELDS_MAX = 40;

    /** The rows of the list: the fields the instance offers, plus any released one it no longer offers (so it can be withdrawn). */
    const personFieldRows = computed(() => {
        const defs = personFieldInfo.value ?? [];
        const keys = [...offeredPersonFields(defs).map((f) => f.key), ...draftPersonFields.value.filter((key) => !offeredPersonFields(defs).some((f) => f.key === key))];
        return keys.map((key) => {
            const info = defs.find((f) => f.key === key);
            const checked = draftPersonFields.value.includes(key);
            const secLevel = info?.secLevel ?? null;
            const reach = deviceReach.value;
            const offered =
                !!info &&
                info.isActive &&
                secLevel !== null &&
                typeof reach === 'number' &&
                secLevel <= reach &&
                (securityLevels.value === null || securityLevels.value.some((l) => l.id === secLevel));
            const name = personFieldName(key);
            const note = offered ? t.setup.personFields.level(levelName(secLevel!)) : secLevel === null ? t.setup.personFields.levelUnknown : t.setup.personFields.outOfReach(levelName(secLevel));
            return { key, name, checked, offered, note };
        });
    });

    /** What can be ticked (or taken back) stands on the page; the fields the devices do not see wait behind a line of their own. */
    const personFieldParts = computed(() => ({
        open: personFieldRows.value.filter((row) => row.offered || row.checked),
        closed: personFieldRows.value.filter((row) => !row.offered && !row.checked),
    }));

    /** The draft in the order of the list. */
    const orderedDraftFields = (): string[] => personFieldRows.value.filter((row) => row.checked).map((row) => row.key);

    function togglePersonField(key: string, on: boolean): void {
        draftPersonFields.value = on ? [...draftPersonFields.value, key] : draftPersonFields.value.filter((k) => k !== key);
    }

    /** Takes over what was read on arrival. */
    function read(list: GroupSummary[], settings: SettingsDoc | null): void {
        releasedPeopleGroups.value = sortedIds(settings?.peopleGroupIds ?? [], new Set(list.map((g) => g.id)));
        draftPeopleGroups.value = [...releasedPeopleGroups.value];
        releasedPersonFields.value = [...(settings?.personFields ?? settings?.personFieldKeys ?? [])];
        draftPersonFields.value = [...releasedPersonFields.value];
    }

    const dirty = computed(
        () => settingsLoaded.value && (!sameIds(draftPeopleGroups.value, releasedPeopleGroups.value) || !sameIds(draftPersonFields.value, releasedPersonFields.value)),
    );
    function discard(): void {
        draftPeopleGroups.value = [...releasedPeopleGroups.value];
        draftPersonFields.value = [...releasedPersonFields.value];
    }

    /** Releasing person fields asks first: the device reads all fields up to its security level (Plan.md 112, Stück 3, G71, G73). */
    async function confirmSave(): Promise<boolean> {
        if (!draftPersonFields.value.length || sameIds(draftPersonFields.value, releasedPersonFields.value)) return true;
        const names = draftPersonFields.value.map(personFieldName).join(', ');
        const reach = deviceReach.value;
        const level = typeof reach === 'number' ? levelName(reach) : '?';
        return confirm({ message: t.setup.personFields.confirm(names, level), confirmLabel: t.setup.personFields.release });
    }

    /** What the last save has to say: the settings are stored, but the rights of the device group could not follow. */
    const rightsNotice = ref<string | null>(null);

    async function save(): Promise<void> {
        rightsNotice.value = null;
        if (!settingsLoaded.value) return;
        // A group that is gone leaves the release without a word.
        const next = sortedIds(draftPeopleGroups.value, new Set(groups.value.map((g) => g.id)));
        const nextFields = orderedDraftFields();
        // `personFieldKeys` mirrors the old keys for players before 1.59.
        await persistSettings({ peopleGroupIds: next, personFields: nextFields, personFieldKeys: nextFields.filter((key): key is (typeof LEGACY_PERSON_FIELD_KEYS)[number] => (LEGACY_PERSON_FIELD_KEYS as readonly string[]).includes(key)) });
        const previous = releasedPeopleGroups.value;
        releasedPeopleGroups.value = next;
        draftPeopleGroups.value = [...next];
        releasedPersonFields.value = nextFields;
        draftPersonFields.value = [...nextFields];
        // Other groups need other rights: plan and check anew.
        computePlan();
        // The rights follow in the same step; the setting is saved either way, and a device reads no group that is not released.
        const deviceGroup = selected.device;
        if (assistant.allowed && deviceGroup !== null && createdGroupIds.value.includes(deviceGroup)) {
            try {
                await applyPeopleRelease(deviceGroup, previous, next, lockAwareApi());
            } catch (e) {
                rightsNotice.value = t.setup.peopleGroups.rightsFailed(explain(e));
            }
        }
        void check('device');
    }

    /**
     * „Eigene Gruppe anlegen" (Plan.md 112, #259): „Infoscreen-People" is optional and made only on request, next to the two groups
     * of the assistant. Asks first, with what happens; then creates only that group, gives its default role the member-field right, puts the
     * devices in and gives the roles of the device group the right on the new group – nothing else is touched.
     */
    async function addPeopleGroup(): Promise<void> {
        const typeId = createdTypeId.value ?? chosenTypeId.value;
        const deviceId = selected.device;
        if (!data.repository || !data.catalog || typeId === null || deviceId === null) return;
        let spec: GroupSpec[];
        try {
            spec = planProvisioning(planInput('new'));
        } catch (e) {
            assistant.error = explain(e);
            keepPeopleOwn();
            return;
        }
        const seen = spec.find((s) => s.key === 'device')!.grants.filter((g) => g.dataGroup === 'people');
        const lines = [
            t.setup.addPeople.createGroup(GROUP_NAMES.people, typeName(typeId)),
            ...seen.map((g) => t.setup.addPeople.grantDevice(g.label, groupName('device'))),
            t.setup.addPeople.postsOff(GROUP_NAMES.people),
            t.setup.addPeople.addDevices,
        ];
        const message = `${lines.join('\n')}\n\n${t.setup.addPeople.untouched}`;
        if (!(await confirm({ title: t.setup.addPeople.title, message, confirmLabel: t.setup.addPeople.confirm }))) return;
        assistant.running = true;
        assistant.error = null;
        assistant.log = [];
        try {
            await finishPeopleResult(await provisionPeople(spec, typeId, deviceId, lockAwareApi()));
        } catch (e) {
            assistant.error = explain(e);
            assistant.log.push(t.setup.assistantRun.aborted(assistant.error));
        } finally {
            assistant.running = false;
            keepPeopleOwn();
        }
    }

    /** Takes over what `provisionPeople` or `completePeople` did: remembers the group and the devices, saves the settings, checks anew. */
    async function finishPeopleResult(result: Awaited<ReturnType<typeof provisionPeople>>): Promise<void> {
        assistant.log = result.log;
        assistant.error = result.error;
        createdGroupIds.value = [...new Set([...createdGroupIds.value, ...Object.values(result.groupIds)])];
        peopleGroupId.value = result.groupIds.people ?? peopleGroupId.value;
        if (result.deviceIds) peopleDeviceIds.value = result.deviceIds;
        try {
            // Saved even after a failure: what was created must stay removable.
            await persistSettings();
            orphanPeopleId.value = null;
        } catch (e) {
            assistant.error = explainSave(e);
        }
        groups.value = await loadGroups();
        computePlan();
        await Promise.all([check('designer'), check('device')]);
    }

    /**
     * „Einrichtung abschließen": a retrofit that stopped after the group and its rights were made (the settings could not be
     * saved) left a group the page takes for a foreign one. Asks, then adopts it and adds what is missing.
     */
    async function finishPeopleSetup(): Promise<void> {
        const groupId = orphanPeopleId.value;
        const deviceId = selected.device;
        if (!data.repository || !data.catalog || groupId === null || deviceId === null) return;
        let spec: GroupSpec[];
        try {
            spec = planProvisioning(planInput('new'));
        } catch (e) {
            assistant.error = explain(e);
            keepPeopleOwn();
            return;
        }
        const name = groups.value.find((g) => g.id === groupId)?.name ?? GROUP_NAMES.people;
        const message = `${t.setup.addPeople.finishAdopt(name)}\n${t.setup.addPeople.postsOff(name)}\n${t.setup.addPeople.finishMissing}\n\n${t.setup.addPeople.untouched}`;
        if (!(await confirm({ title: t.setup.addPeople.finishTitle, message, confirmLabel: t.setup.addPeople.finishConfirm }))) return;
        assistant.running = true;
        assistant.error = null;
        assistant.log = [];
        try {
            await finishPeopleResult(await completePeople(spec, groupId, deviceId, lockAwareApi()));
        } catch (e) {
            assistant.error = explain(e);
        } finally {
            assistant.running = false;
            keepPeopleOwn();
        }
    }

    /**
     * Whether a group „Infoscreen-People" that is not entered belongs to an interrupted retrofit: exactly one such group, active,
     * and the device group holds the right to see it (1104). Anything else stays foreign and untouched.
     */
    async function findOrphanPeople(): Promise<void> {
        orphanPeopleId.value = null;
        if (demo.value || peopleGroupId.value !== null || selected.device === null || !createdGroupIds.value.includes(selected.device)) return;
        if (!groups.value.some((g) => g.name === GROUP_NAMES.people && !createdGroupIds.value.includes(g.id))) return;
        try {
            const rights = await loadGroupRights(selected.device);
            orphanPeopleId.value = orphanPeopleGroup(groups.value, createdGroupIds.value, rights.roles.map((r) => r.grants));
        } catch {
            // Not readable: the group stays foreign, as before.
        }
    }

    return {
        dirty,
        discard,
        save,
        read,
        confirmSave,
        rightsNotice,
        draftPeopleGroups,
        releasableGroups,
        releasePeopleGroup,
        withdrawPeopleGroup,
        draftPersonFields,
        deviceReach,
        levelName,
        PERSON_FIELDS_MAX,
        personFieldRows,
        personFieldParts,
        togglePersonField,
        peopleOwn,
        addPeopleGroup,
        finishPeopleSetup,
        findOrphanPeople,
    } satisfies SettingsForm & Record<string, unknown>;
}
