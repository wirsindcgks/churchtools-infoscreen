import { reactive, ref } from 'vue';
import { t } from '../../i18n/designer';
import { CONTROL_CATEGORY } from '../../agenda/control';
import { AUTH, checkDesignerGroup, checkDeviceGroup, memberHoldings, type Check, type Grant, type RequiredRight } from '../../setup/checks';
import { loadGroupRights, loadMemberFieldLevels, loadPersonGrants, loadRightOrigins, personGroups } from '../../setup/load';
import { grantableServiceGroups } from '../../setup/service-groups';
import { GROUP_NAMES, type GrantSpec } from '../../setup/provision';
import { CATEGORIES, STATUS_CATEGORY, type CategoryKey } from '../../store/screen-repository';
import { CHANGELOG_CATEGORY } from '../../store/changelog';
import { DRAFTS_CATEGORY } from '../../store/drafts';
import type { Side } from './setup-context';
import type { SetupCore } from './useSetupCore';

/** The checks of the two groups (Plan.md, 9): what a page shows beside a choice, and what the mark of the overview counts. */
export function useSetupChecks(core: SetupCore) {
    const { data, groups, selected, wikiCategory, plan, createdGroupIds, peopleGroupId, musicianGroupId, rehearsalScreenIds, clickScreenIds, groupNameById, releasedCalendars, releasedPeopleGroups, releasedPersonFields, personFieldInfo, securityLevels, personFieldName, roomTypeMissing, loadPersonFields, explain } = core;

    const NOT_MODULE: number[] = [AUTH.calendarView, AUTH.resourceView, AUTH.eventsView, AUTH.eventView, AUTH.agendaView, AUTH.wikiView, AUTH.wikiCategoryView, AUTH.wikiCategoryEdit, AUTH.groupWithMembersView, AUTH.memberFieldsView, AUTH.songCategoryView];

    /** Rights a side must not hold – what the assistant takes back (Plan.md, F). */
    function forbiddenRights(side: Side): RequiredRight[] | null {
        return plan.value?.find((g) => g.key === side)?.forbidden ?? null;
    }

    /** The module rights a side needs – exactly what the assistant grants, so both agree. */
    function moduleRights(side: Side): RequiredRight[] | null {
        const spec = plan.value?.find((g) => g.key === side);
        // The rights on the category `steuerung` are named in their own check (`controlRights`).
        const isControl = (g: GrantSpec): boolean => data.controlCategoryId !== null && g.dataId?.length === 1 && g.dataId[0] === data.controlCategoryId;
        return spec ? spec.grants.filter((g) => !NOT_MODULE.includes(g.authId) && !isControl(g)) : null;
    }
    const checks = reactive<Record<Side, Check[] | null>>({ designer: null, device: null });
    const busy = reactive<Record<Side, boolean>>({ designer: false, device: false });
    /**
     * The security level the devices of the device group reach with „Personendaten sehen“: what each device holds, the smallest of all.
     * Set by the device check; null until a group is chosen and checked. Without device accounts the default role of the group counts.
     */
    const deviceHoldings = ref<{ grants: Grant[]; personLevels?: { groupId: number; level: number }[] | null }[] | null>(null);

    /**
     * Members of a group, as `check()` already loaded it while checking designers
     * or devices – reused by the removal dialog instead of a fetch of its
     * own. Unknown for a created group that is neither side's current choice.
     */
    const groupMemberCounts = reactive<Record<number, number>>({});
    /** The name of the data a right is for, to name what a device holds beyond its plan (Plan.md 94 B). */
    function dataName(authId: number, dataId: number): string | undefined {
        if (authId === AUTH.wikiCategoryView || authId === AUTH.wikiCategoryEdit) {
            return data.wikiNames.get(dataId);
        }
        if (dataId === data.categories.status) return STATUS_CATEGORY.name;
        if (dataId === data.categories.drafts) return DRAFTS_CATEGORY.name;
        if (dataId === data.categories.changelog) return CHANGELOG_CATEGORY.name;
        if (dataId === data.controlCategoryId) return CONTROL_CATEGORY.name;
        const key = (Object.keys(CATEGORIES) as CategoryKey[]).find((k) => data.categories[k] === dataId);
        return key && CATEGORIES[key].name;
    }

    /**
     * Whether posts are switched off in a group the assistant made and keeps them off in (the devices and the people, Plan.md 112);
     * `undefined` for any other group – its posts rights count – and where the list did not say.
     */
    function postsDisabledIn(groupId: number): boolean | undefined {
        if (!createdGroupIds.value.includes(groupId) || (groupId !== peopleGroupId.value && groupId !== musicianGroupId.value && groupId !== selected.device)) return undefined;
        const enabled = groups.value.find((g) => g.id === groupId)?.postsEnabled;
        return typeof enabled === 'boolean' ? !enabled : undefined;
    }

    async function check(side: Side): Promise<void> {
        const groupId = selected[side];
        checks[side] = null;
        if (side === 'device') deviceHoldings.value = null;
        if (groupId === null) return;
        busy[side] = true;
        try {
            const rights = await loadGroupRights(groupId);
            groupMemberCounts[groupId] = rights.members.length;
            if (side === 'designer') {
                checks.designer = checkDesignerGroup({
                    statusId: rights.group.statusId,
                    roles: rights.roles,
                    wikiCategoryId: data.wikiCategoryId,
                    wikiCategoryName: wikiCategory.value?.name,
                    moduleRights: moduleRights('designer'),
                    forbidden: forbiddenRights('designer'),
                    roomIds: data.rooms.map((r) => r.id),
                    controlRights: data.controlCategoryId === null || !rehearsalScreenIds.value.length ? undefined : (plan.value?.find((spec) => spec.key === 'designer')?.grants.filter((g) => g.dataId?.length === 1 && g.dataId[0] === data.controlCategoryId) ?? []),
                });
            } else {
                // The fields and the levels: without them the check runs as well, only blind to what a device reaches.
                await loadPersonFields();
                const members = await Promise.all(
                    rights.members.map(async (m) => {
                        const person = await loadPersonGrants(m.personId);
                        // Only the warning depends on these reads: if they fail, the member is checked without it.
                        const [memberships, origins, levelsRead] = await Promise.all([
                            personGroups(m.personId).catch(() => null),
                            loadRightOrigins(m.personId).catch(() => null),
                            loadMemberFieldLevels(m.personId).catch(() => null),
                        ]);
                        const memberFieldLevels = levelsRead?.memberFieldLevels ?? null;
                        const personLevels = levelsRead?.personLevels ?? null;
                        const names = new Map((memberships ?? []).filter((g) => g.id !== groupId).map((g) => [g.id, g.name]));
                        for (const o of origins ?? []) if (o.groupId !== groupId && !names.has(o.groupId)) names.set(o.groupId, t.setup.groupFallback(o.groupId));
                        const otherGroups =
                            memberships === null && origins === null
                                ? null
                                : [...names].map(([id, name]) => ({
                                      id,
                                      name,
                                      postsDisabled: postsDisabledIn(id),
                                      grants: origins
                                          ? origins.filter((o) => o.groupId === id).flatMap((o) => (o.dataIds ?? [null]).map((dataId) => ({ authId: o.authId, dataId })))
                                          : null,
                                  }));
                        return { label: person.label, grants: [...m.roleGrants, ...person.grants], otherGroups, memberFieldLevels, personLevels };
                    }),
                );
                deviceHoldings.value = members.length
                    ? members.map((m) => ({ grants: memberHoldings(m), personLevels: m.personLevels }))
                    : [{ grants: rights.roles.find((r) => r.isDefault)?.grants ?? [] }];
                checks.device = checkDeviceGroup({
                    statusId: rights.group.statusId,
                    deviceGroup: { id: groupId, name: groupNameById(groupId) },
                    members,
                    calendars: data.calendars,
                    usedCalendarIds: data.usedCalendarIds,
                    publicCalendarIds: data.publicCalendarIds,
                    rooms: data.rooms,
                    roomTypeMissing: roomTypeMissing.value,
                    usedRoomIds: data.usedRoomIds,
                    appointmentRooms: data.appointmentRooms,
                    serviceCalendarIds: data.serviceCalendarIds,
                    agendaCalendarIds: data.agendaCalendarIds,
                    agendaServiceGroupIds: grantableServiceGroups(data.agendaServiceGroupIds, data.serviceGroupList),
                    songsheetInUse: data.songsheetInUse,
                    rehearsalScreens: rehearsalScreenIds.value.length > 0,
                    clickScreens: clickScreenIds.value.length > 0,
                    controlRights: data.controlCategoryId === null ? undefined : (plan.value?.find((spec) => spec.key === 'device')?.grants.filter((g) => g.dataId?.length === 1 && g.dataId[0] === data.controlCategoryId) ?? []),
                    screenCalendarIds: releasedCalendars.value,
                    videoInUse: data.videoInUse,
                    peopleGroup: peopleGroupId.value === null ? undefined : { id: peopleGroupId.value, name: groups.value.find((g) => g.id === peopleGroupId.value)?.name ?? GROUP_NAMES.people },
                    peopleInUse: data.peopleInUse,
                    releasedPeopleGroups: releasedPeopleGroups.value.map((id) => ({ id, name: groupNameById(id) })),
                    releasedPersonFields: releasedPersonFields.value.map((key) => ({ key, name: personFieldName(key), level: personFieldInfo.value?.find((f) => f.key === key)?.secLevel ?? null })),
                    securityLevels: securityLevels.value,
                    devicePostsDisabled: postsDisabledIn(groupId),
                    wikiCategoryId: data.wikiCategoryId,
                    moduleRights: moduleRights('device'),
                    // Only with the catalogue: without the plan nobody knows what a device needs (Plan.md 58 E). The member fields
                    // (10126) are read within the people group, whose role the device sits in, or in a released group – wanted as well, though the administrator
                    // grants them, not the assistant (Plan.md 112, G73).
                    plannedAuthIds: plan.value
                        ? [
                              ...(plan.value.find((spec) => spec.key === 'device')?.grants.map((g) => g.authId) ?? []),
                              ...(plan.value.some((spec) => spec.key === 'people') || releasedPeopleGroups.value.length ? [AUTH.memberFieldsView] : []),
                          ]
                        : undefined,
                    plannedGrants: plan.value?.find((spec) => spec.key === 'device')?.grants,
                    dataName,
                    authName: (authId) => data.catalog?.name(authId),
                });
            }
            if (selected.designer !== null && selected.designer === selected.device) {
                checks[side]!.unshift({
                    level: 'warn',
                    category: 'group',
                    text: t.setup.groups.sameGroup,
                    detail: t.setup.groups.sameGroupDetail,
                });
            }
        } catch (e) {
            checks[side] = [{ level: 'fail', category: 'group', text: t.setup.groups.checkFailed, detail: explain(e) }];
        } finally {
            busy[side] = false;
        }
    }

    return { checks, busy, check, deviceHoldings, groupMemberCounts };
}

export type SetupChecks = ReturnType<typeof useSetupChecks>;
