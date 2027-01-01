import { ref } from 'vue';
import { currentPerson, httpStatus, instanceBaseUrl, personUrl } from '../../ct/client';
import type { DeviceAccountInfo, RemoveGroupInfo } from '../../designer/RemoveSetupDialog.vue';
import { useConfirm } from '../../designer/useConfirm';
import { t } from '../../i18n/designer';
import { setCategoryInMenu, createCategory, wikiRestoreLogLine, WIKI_CATEGORY_NAME } from '../../media/wiki';
import { canViewWiki, deleteGroup, groupMemberNames, loadGroups, personGroupIds } from '../../setup/load';
import { bindingLocks, readLocks } from '../../setup/locks';
import { setRightsPending } from '../../setup/pending';
import {
    applyRefresh,
    devicePasswordRecommendationLogLine,
    GROUP_NAMES,
    planProvisioning,
    plannedLocked,
    provision,
    readRefresh,
    refreshIsEmpty,
    refreshLogLine,
    REMOVE_SETUP_NEXT_STEPS_LOG_LINE,
    removeCreatedGroups,
    type RefreshState,
} from '../../setup/provision';
import { wikiCategoryCreation } from '../../setup/wiki-creation';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';

/**
 * The assistant of the page „Gruppen und Rechte" (Plan.md, 9): create the groups, bring their rights up to date, take the
 * setup back. `onMusiciansRemoved` clears the choice of the page „Musiker" when its group goes.
 */
export function useAssistant(core: SetupCore, { check, groupMemberCounts }: Pick<SetupChecks, 'check' | 'groupMemberCounts'>, onMusiciansRemoved: () => void) {
    const { data, groups, selected, wikiCategory, plan, planProblem, createdGroupIds, peopleGroupId, musicianGroupId, musicianSourceGroupIds, peopleDeviceIds, chosenTypeId, createdTypeId, chosenTypeName, createdWikiCategoryId, assistant, computePlan, planInput, persistSettings, lockAwareApi, explain } = core;
    const { confirm } = useConfirm();

    const removeDialog = ref<{ groups: RemoveGroupInfo[]; ownMemberOf: string[]; deviceAccounts: DeviceAccountInfo[]; deviceGroupName: string } | null>(null);

    async function runAssistant(): Promise<void> {
        const groupTypeId = chosenTypeId.value;
        if (groupTypeId === null) return;
        const question = t.setup.assistantRun.question(chosenTypeName.value, GROUP_NAMES.designer, GROUP_NAMES.device);
        if (!data.repository || !(await confirm({ message: question, confirmLabel: t.setup.groups.create }))) return;
        assistant.running = true;
        assistant.error = null;
        assistant.log = [];
        try {
            // Before anything is created, groups included: no second wiki area for one the administrator cannot see (Plan.md 55 B).
            const creation = wikiCategoryCreation({
                visibleCategoryId: data.wikiCategoryId,
                createdCategoryId: createdWikiCategoryId.value,
                canViewWiki: await canViewWiki(),
            });
            if (!creation.create && creation.problem) throw new Error(creation.problem);
            // Before the wiki area too: a lock stops the assistant with nothing created (Plan.md 110). The id of an area still
            // to be created is unknown – like a new group, only a lock on all areas can meet its rights.
            const lockState = await readLocks();
            computePlan();
            if (plan.value) {
                const draft = creation.create ? planProvisioning({ ...planInput(), wikiCategoryId: Number.NaN }) : plan.value;
                const blocked = plannedLocked(draft, bindingLocks(lockState));
                if (blocked.length) throw new Error(t.setup.locks.collective(blocked.map((b) => t.setup.locks.item(b.label, b.group))));
            }
            if (creation.create) {
                wikiCategory.value = await createCategory();
                data.wikiCategoryId = wikiCategory.value.id;
                createdWikiCategoryId.value = wikiCategory.value.id;
                assistant.log.push(t.setup.assistantRun.wikiCreated(WIKI_CATEGORY_NAME));
            }
            computePlan();
            if (!plan.value) throw new Error(planProblem.value ?? t.setup.plan.none);
            const result = await provision(plan.value, groupTypeId, lockAwareApi(), {}, lockState);
            assistant.log.push(...result.log);
            assistant.error = result.error;
            createdGroupIds.value = [...createdGroupIds.value, ...Object.values(result.groupIds)];
            createdTypeId.value = groupTypeId;
            selected.designer = result.groupIds.designer ?? selected.designer;
            selected.device = result.groupIds.device ?? selected.device;
            peopleGroupId.value = result.groupIds.people ?? peopleGroupId.value;
            if (result.deviceIds) peopleDeviceIds.value = result.deviceIds;
            // Saved even after a failure: what was created must stay removable.
            await persistSettings();
            groups.value = await loadGroups();
            // The device's right on the people group names its id now.
            computePlan();
            await Promise.all([check('designer'), check('device')]);
        } catch (e) {
            assistant.error = explain(e);
            assistant.log.push(t.setup.assistantRun.aborted(assistant.error));
        } finally {
            assistant.running = false;
        }
    }

    /** What „Rechte aktualisieren" found, while the dialog asks (Plan.md 62). */
    const refreshDialog = ref<{ state: RefreshState } | null>(null);

    /**
     * First step of „Rechte aktualisieren": reads what the created groups hold and plans. Changes show in a dialog
     * before anything is written; without changes the log just says so. Only calendars and rooms the administrator
     * sees can be taken back (Plan.md 62).
     */
    async function updateRights(): Promise<void> {
        if (!plan.value) return;
        const groupIds = {
            designer: createdGroupIds.value.includes(selected.designer ?? -1) ? selected.designer! : undefined,
            device: createdGroupIds.value.includes(selected.device ?? -1) ? selected.device! : undefined,
            people: createdGroupIds.value.includes(peopleGroupId.value ?? -1) ? peopleGroupId.value! : undefined,
            musician: createdGroupIds.value.includes(musicianGroupId.value ?? -1) ? musicianGroupId.value! : undefined,
        };
        assistant.running = true;
        assistant.error = null;
        try {
            const known = {
                calendarIds: data.calendars.map((c) => c.id),
                roomIds: data.rooms.map((r) => r.id),
                serviceGroupIds: data.serviceGroupList.flatMap((g) => (typeof g.id === 'number' ? [g.id] : [])),
            };
            const names = {
                calendars: new Map(data.calendars.map((c) => [c.id, c.name] as const)),
                rooms: new Map(data.rooms.map((r) => [r.id, r.name] as const)),
                groups: new Map(groups.value.map((g) => [g.id, g.name] as const)),
                serviceGroups: new Map(data.serviceGroupList.flatMap((g) => (typeof g.id === 'number' ? [[g.id, (g.name ?? '').trim()] as const] : []))),
            };
            const state = await readRefresh(plan.value, groupIds, known, names, lockAwareApi(), peopleDeviceIds.value, await readLocks());
            if (state.blocked.length) {
                assistant.error = t.setup.locks.collective(state.blocked.map((b) => t.setup.locks.item(b.label, b.group)));
                assistant.log = [t.setup.assistantRun.aborted(assistant.error)];
                return;
            }
            if (refreshIsEmpty(state.groups)) {
                setRightsPending(false);
                assistant.log = state.groups.map(refreshLogLine);
                return;
            }
            setRightsPending(true);
            refreshDialog.value = { state };
        } catch (e) {
            assistant.error = explain(e);
            assistant.log = [t.setup.assistantRun.aborted(assistant.error)];
        } finally {
            assistant.running = false;
        }
    }

    /** Second step, after „Übernehmen": writes what the dialog showed. */
    async function confirmRefresh(): Promise<void> {
        const open = refreshDialog.value;
        refreshDialog.value = null;
        if (!open || !plan.value) return;
        assistant.running = true;
        assistant.error = null;
        try {
            const result = await applyRefresh(plan.value, open.state, lockAwareApi());
            assistant.log = result.log;
            assistant.error = result.error;
            if (!result.error) setRightsPending(false);
            if (result.deviceIds && peopleGroupId.value !== null) {
                peopleDeviceIds.value = result.deviceIds;
                await persistSettings().catch((e: unknown) => assistant.log.push(t.setup.assistantRun.aborted(explain(e))));
            }
            // Posts may have been switched off: the check reads them from the list of groups.
            groups.value = await loadGroups();
            await Promise.all([check('designer'), check('device')]);
        } finally {
            assistant.running = false;
        }
    }

    /**
     * Opens the confirmation dialog for „Automatische Einrichtung rückgängig machen" – but only
     * once this account has saved the settings unchanged: without that right
     * the deletion could never be recorded, and every retry would run into an
     * already-gone group and stop right there (Plan.md, F; gemessen 2026-09-28,
     * Abnahme P1). A real save, not a look at `/permissions/global`: what that
     * reports for a system administrator is unmeasured.
     */
    async function openRemoveSetup(): Promise<void> {
        if (!data.repository) return;
        assistant.error = null;
        try {
            await persistSettings();
        } catch (e) {
            assistant.error =
                httpStatus(e) === 403 ? t.setup.removeNotAllowed403 : t.setup.removeNotSaved(explain(e));
            return;
        }
        const affected: RemoveGroupInfo[] = createdGroupIds.value.map((id) => {
            const group = groups.value.find((g) => g.id === id);
            return { id, name: group?.name ?? null, memberCount: groupMemberCounts[id] };
        });
        let ownGroupIds: number[] = [];
        try {
            const person = await currentPerson();
            ownGroupIds = await personGroupIds(person.id);
        } catch {
            // Only the warning about locking oneself out is lost – the dialog still opens and removal still works.
        }
        let deviceAccounts: DeviceAccountInfo[] = [];
        const deviceGroupId = deviceGroupIdForRemoval();
        try {
            if (deviceGroupId !== null) {
                const members = await groupMemberNames(deviceGroupId);
                const baseUrl = instanceBaseUrl();
                deviceAccounts = members.map((m) => ({ ...m, url: personUrl(baseUrl, m.personId) }));
            }
        } catch {
            // Only naming the device accounts is lost – e.g. the group is already gone (404). The dialog still opens.
        }
        removeDialog.value = {
            groups: affected,
            ownMemberOf: affected.filter((g) => ownGroupIds.includes(g.id)).map((g) => g.name ?? t.setup.groupFallback(g.id)),
            deviceAccounts,
            deviceGroupName: groups.value.find((g) => g.id === deviceGroupId)?.name ?? GROUP_NAMES.device,
        };
    }

    /**
     * The device group's id for „Automatische Einrichtung rückgängig machen" (Plan.md, F; G18): by
     * name where a group of that name is among the created ones, else by the
     * device side's own choice – but only if that choice is itself one of the
     * assistant's own groups. A group nobody can name anymore stays without
     * device accounts; the dialog still opens.
     */
    function deviceGroupIdForRemoval(): number | null {
        const byName = groups.value.find((g) => g.name === GROUP_NAMES.device && createdGroupIds.value.includes(g.id));
        if (byName) return byName.id;
        return selected.device !== null && createdGroupIds.value.includes(selected.device) ? selected.device : null;
    }

    /**
     * Shows the wiki area among „Kategorien" again once the groups behind it are
     * gone (Plan.md, F, 2026-09-28): with „Infoscreen-Designer" removed, only
     * administrators reach the area anyway, so it no longer needs to hide under
     * „Ausgeblendet" – it stays, whether or not the assistant created it, and a
     * failed toggle is only logged, never treated as a failure of the removal.
     */
    async function restoreWikiVisibility(): Promise<void> {
        if (!wikiCategory.value) return;
        if (wikiCategory.value.inMenu !== false) {
            assistant.log.push(wikiRestoreLogLine(wikiCategory.value.name, 'already-shown'));
            return;
        }
        try {
            wikiCategory.value = await setCategoryInMenu(wikiCategory.value, true);
            assistant.log.push(wikiRestoreLogLine(wikiCategory.value.name, 'shown'));
        } catch (e) {
            assistant.log.push(wikiRestoreLogLine(wikiCategory.value?.name ?? WIKI_CATEGORY_NAME, { error: explain(e) }));
        }
    }

    /**
     * Runs the removal once the dialog confirms it. The dialog closes right
     * away: progress and errors of every assistant action already have one place
     * on the page, the assistant card below – showing them a second time inside
     * a dialog that is about to disappear would only split the story in two.
     */
    async function confirmRemoveSetup(): Promise<void> {
        if (!data.repository) return;
        // Kept beyond closing the dialog: once the device group is gone, this is the only record of who its members were.
        const deviceAccountNames = removeDialog.value?.deviceAccounts.map((a) => a.name) ?? [];
        removeDialog.value = null;
        assistant.running = true;
        assistant.error = null;
        try {
            const result = await removeCreatedGroups(
                createdGroupIds.value,
                { designer: selected.designer, device: selected.device },
                async (id) => {
                    try {
                        await deleteGroup(id);
                        return 'deleted';
                    } catch (e) {
                        // Already gone – e.g. a save that failed after a previous run (Plan.md, F).
                        if (httpStatus(e) === 404) return 'gone';
                        throw new Error(explain(e));
                    }
                },
            );
            assistant.log = result.log;
            assistant.error = result.error;
            createdGroupIds.value = result.remaining;
            selected.designer = result.selected.designer ?? null;
            selected.device = result.selected.device ?? null;
            if (peopleGroupId.value !== null && result.removed.includes(peopleGroupId.value)) peopleGroupId.value = null;
            if (musicianGroupId.value !== null && result.removed.includes(musicianGroupId.value)) {
                musicianGroupId.value = null;
                musicianSourceGroupIds.value = [];
                onMusiciansRemoved();
            }
            computePlan();
            // Runs before the save below, but cannot block it: it only ever
            // pushes a log line, never throws (Plan.md, F).
            if (result.error === null) {
                await restoreWikiVisibility();
                if (deviceAccountNames.length) {
                    assistant.log.push(devicePasswordRecommendationLogLine(deviceAccountNames));
                }
                // Only shown once removal went through cleanly: the manual steps left over
                // (extension, device accounts, wiki area) still apply (docs/Einrichtung.md).
                assistant.log.push(REMOVE_SETUP_NEXT_STEPS_LOG_LINE);
            }
            // Saved even after a failure: what is still there must stay removable (Plan.md, F).
            await persistSettings();
            // Not shown again, even if ChurchTools still had them in the same list request.
            groups.value = (await loadGroups()).filter((g) => !result.removed.includes(g.id));
            await Promise.all([check('designer'), check('device')]);
        } catch (e) {
            assistant.error = explain(e);
        } finally {
            assistant.running = false;
        }
    }

    return { runAssistant, refreshDialog, updateRights, confirmRefresh, removeDialog, openRemoveSetup, confirmRemoveSetup };
}
