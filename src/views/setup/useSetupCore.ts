import { computed, reactive, ref, type ComputedRef } from 'vue';
import { EXTENSION_KEY } from '../../config';
import { t } from '../../i18n/designer';
import { failureReason } from '../../designer/failure-reason';
import { fetchPersonFields, fetchSecurityLevels, type Calendar, type PersonFieldInfo, type SecurityLevel } from '../../ct/api';
import type { ServiceGroupResponse } from '../../appointments/services';
import { httpStatus, serverMessage } from '../../ct/client';
import { GROUP_RIGHT_NAMES, settingsAbilities, type GroupPermissions, type SettingsButton } from '../../setup/abilities';
import { setCategoryInMenu, type WikiCategory } from '../../media/wiki';
import type { ScreenDoc } from '../../model/schema';
import { resourceTypesOf, roomTypeIdsOf, type ResourceMasterdata, type ResourceTypeInfo, type RoomInfo } from '../../rooms/normalize';
import { grantableCalendars as grantable } from '../../setup/calendars';
import { grantableServiceGroups } from '../../setup/service-groups';
import type { AuthCatalog } from '../../setup/catalog';
import { LockedPermissionError, withLockNames } from '../../setup/locks';
import { churchToolsProvisionApi, type GroupSummary } from '../../setup/load';
import { changedFields, settingsToSave, type SettingsFields } from '../../setup/settings-doc';
import { GROUP_NAMES, planProvisioning, type GroupSpec, type GroupTypeChoice, type PlanInput, type ProvisionApi } from '../../setup/provision';
import { CATEGORIES, type CategoryKey, type ScreenRepository } from '../../store/screen-repository';
import type { SetupPage, Side } from './setup-context';

/**
 * What the pages of the settings share (Plan.md 161 I): the values as stored, what the instance answered, the plan of the
 * assistant and the saving. `SetupView` makes it once; the forms and the pages get it handed in. The choice on a page until
 * „Speichern" lives in that page's form.
 */
export function useSetupCore(page: ComputedRef<SetupPage>) {
    const groups = ref<GroupSummary[]>([]);
    const selected = reactive<Record<Side, number | null>>({ designer: null, device: null });
    const error = ref<string | null>(null);
    /** The groups as stored – the choice above may differ until „Speichern". */
    const savedGroups = reactive<Record<Side, number | null>>({ designer: null, device: null });

    /**
     * Not reactive: a page sees a change only together with a ref set after it – on arrival `settingsLoaded` and `assistant.allowed`
     * (`SetupView.vue`), which must stay behind these.
     */
    const data = {
        repository: null as ScreenRepository | null,
        wikiCategoryId: null as number | null,
        calendars: [] as Calendar[],
        /** The calendars the public user sees – "public" (Plan.md 73, G53). */
        publicCalendarIds: [] as number[],
        usedCalendarIds: [] as number[],
        /** Rooms the administrator sees; empty when the master data is unreadable – the page runs on (G45). */
        rooms: [] as RoomInfo[],
        usedRoomIds: [] as number[],
        /** A block shows the rooms of its appointments (Plan.md 50). */
        appointmentRooms: false,
        /** The calendars of the blocks that show services (Plan.md 51). */
        serviceCalendarIds: [] as number[],
        /** The calendars of the blocks "Ablauf" (Plan.md 118). */
        agendaCalendarIds: [] as number[],
        /** The service groups whose notes the blocks "Ablauf" show, not the open ones, and what the administrator sees of them (Plan.md 119). */
        agendaServiceGroupIds: [] as number[],
        serviceGroupList: [] as ServiceGroupResponse[],
        /** A screen shows a video (Plan.md 52). */
        videoInUse: false,
        /** A slide shows the block "Personen" (Plan.md 112). */
        peopleInUse: false,
        /** A slide shows the block "Liedblatt" (Plan.md 121). */
        songsheetInUse: false,
        /** The id of the category `steuerung` (Plan.md 121 E); null while there is none or this person cannot see it. */
        controlCategoryId: null as number | null,
        catalog: null as AuthCatalog | null,
        /** Names of the wiki areas by id, to name what a device sees beyond its own (Plan.md 94 B). */
        wikiNames: new Map<number, string>(),
        /** `status` is the category of the signs of life (Plan.md 59), no required one: the plan takes it when it is there. */
        /** `drafts` likewise (Plan.md 79): the designers' drafts, which a device never gets rights on. */
        categories: {} as Partial<Record<CategoryKey, number>> & { status?: number; drafts?: number; changelog?: number },
    };

    /** Whether this person may save the settings (module right on the category); `undefined` while unknown – then nothing is blocked. */
    const settingsWritable = ref<boolean | undefined>(undefined);
    /**
     * Role concept (2026-09-24): the setup belongs to ChurchTools administrators –
     * they install the extension and hand out the rights. Designers change
     * content, devices only read. Who may manage permissions counts as admin.
     */
    const admin = ref<boolean | null>(null);

    /**
     * Whether the card "Mediathek im Wiki" can be decided yet: only once the demo
     * mode and the wiki area are known does the overview know whether to show it.
     */
    const settingsLoaded = ref(false);
    /** The screens, for the addresses of the TVs and the choices of the musicians. */
    const screens = ref<ScreenDoc[]>([]);

    /** The media library's wiki area, for „im Wiki ausblenden" (G36). */
    const wikiCategory = ref<WikiCategory | null>(null);
    const wikiBusy = ref(false);
    const wikiError = ref<string | null>(null);

    async function toggleWikiMenu(): Promise<void> {
        if (!wikiCategory.value) return;
        wikiBusy.value = true;
        wikiError.value = null;
        try {
            wikiCategory.value = await setCategoryInMenu(wikiCategory.value, !(wikiCategory.value.inMenu ?? true));
        } catch (e) {
            wikiError.value = failureReason(e);
        } finally {
            wikiBusy.value = false;
        }
    }

    /** The setup assistant (Plan.md, 9): what it would do, and what it did. */
    const demo = ref(false);
    const plan = ref<GroupSpec[] | null>(null);
    const planProblem = ref<string | null>(null);
    const createdGroupIds = ref<number[]>([]);
    /** The group "Infoscreen-People" of the block "Personen" (Plan.md 112), from the settings; null for installations from before. */
    const peopleGroupId = ref<number | null>(null);
    /** The group "Infoscreen-Musiker" (Plan.md 121 E3), from the settings; null while there is none. */
    const musicianGroupId = ref<number | null>(null);

    /** The band groups whose members the automatic membership puts into it, as stored. */
    const musicianSourceGroupIds = ref<number[]>([]);
    /** The screens and rehearsal presentations released for the rehearsal override (Plan.md 125 A), as stored. */
    const rehearsalScreenIds = ref<string[]>([]);
    const rehearsalPlaylistIds = ref<string[]>([]);
    /** The screens released for the click steering (Plan.md 124 B), as stored. */
    const clickScreenIds = ref<string[]>([]);
    /** `controlCategoryId` is no ref: this is set with it. */
    const hasControlCategory = ref(false);

    /** The person ids of the device accounts in that group, from the settings: the player leaves them out of the cards (schema 1.52). */
    const peopleDeviceIds = ref<number[]>([]);

    /** A group „Infoscreen-People" that an interrupted retrofit left behind (Plan.md 112): active, not entered, seen by the device group. */
    const orphanPeopleId = ref<number | null>(null);
    /** The group rights of this account (Plan.md 63); `undefined` while unknown or unreadable – then nothing is greyed out. */
    const groupPermissions = ref<GroupPermissions | undefined>(undefined);
    /** The group types of the instance (Plan.md 71); `undefined` while unknown, `null` when they could not be loaded. */
    const groupTypes = ref<GroupTypeChoice[] | null | undefined>(undefined);
    /** The type the administrator picks for the new groups – „Merkmal" where the instance has it. */
    const chosenTypeId = ref<number | null>(null);
    /** The type the assistant created its groups with: from the settings, else „Merkmal" (installations before 1.25). */
    const createdTypeId = ref<number | null>(null);
    const abilities = computed(() =>
        settingsAbilities(groupTypes.value === undefined || groupTypes.value === null ? undefined : groupPermissions.value, createdGroupIds.value, {
            createTypeId: chosenTypeId.value,
            createdTypeId: createdTypeId.value,
        }),
    );
    const typeName = (id: number | null): string | undefined => groupTypes.value?.find((type) => type.id === id)?.name;
    const chosenTypeName = computed(() => typeName(chosenTypeId.value));
    function abilityHint(button: SettingsButton): string | null {
        const { allowed, missing } = abilities.value[button];
        if (allowed) return null;
        const typeRight = missing.some((m) => m === GROUP_RIGHT_NAMES.createType || m === GROUP_RIGHT_NAMES.viewType);
        return t.setup.abilityHint(missing, typeRight ? chosenTypeName.value : undefined);
    }
    /** The wiki category the assistant created itself – the only one it may ever delete (Plan.md, F). */
    const createdWikiCategoryId = ref<number | null>(null);
    const assistant = reactive({ allowed: false, running: false, log: [] as string[], error: null as string | null });

    /** A side's group by its current name – it may have been renamed (Plan.md 84); the assistant's name until the list is there. */
    function groupName(side: Side): string {
        return groups.value.find((g) => g.id === savedGroups[side])?.name ?? GROUP_NAMES[side];
    }

    const groupNameById = (id: number): string => groups.value.find((g) => g.id === id)?.name ?? t.setup.groupFallback(id);

    /** Groups under the assistant's names that it did not create: it never takes them over. */
    const wikiMissing = computed(() => plan.value !== null && wikiCategoryIdKnown.value === false);
    const wikiCategoryIdKnown = ref(true);

    const foreignGroups = computed(() =>
        groups.value.filter(
            (g) => Object.values(GROUP_NAMES).includes(g.name as never) && !createdGroupIds.value.includes(g.id) && g.id !== orphanPeopleId.value,
        ),
    );

    /** The release of single non-public calendars for screens (Plan.md 85 b) as stored – only calendars that still exist and are not public. */
    const releasedCalendars = ref<number[]>([]);
    /** The existing groups released for the block "Personen" (Plan.md 112, Stück 2a) as stored – only groups that still exist. */
    const releasedPeopleGroups = ref<number[]>([]);
    /**
     * The person fields released for the block "Personen" (Plan.md 112, Stück 3) as stored. `personFieldInfo` is what the instance
     * says about the fields (`GET /fields`), `securityLevels` its security levels (`GET /securitylevels`), both read once per visit.
     */
    const releasedPersonFields = ref<string[]>([]);
    const personFieldInfo = ref<PersonFieldInfo[] | null>(null);
    const securityLevels = ref<SecurityLevel[] | null>(null);
    const personFieldsFailed = ref(false);
    let personFieldsLoad: Promise<void> | null = null;

    /** The fields and the levels, read once; both come or none (then `personFieldsFailed`). Resolves also on failure. */
    function loadPersonFields(): Promise<void> {
        if (!data.repository) return Promise.resolve();
        personFieldsLoad ??= (async () => {
            try {
                const [info, levels] = await Promise.all([fetchPersonFields(), fetchSecurityLevels()]);
                personFieldInfo.value = info;
                securityLevels.value = levels;
            } catch {
                personFieldsFailed.value = true;
            }
        })();
        return personFieldsLoad;
    }

    const personFieldName = (key: string): string => personFieldInfo.value?.find((f) => f.key === key)?.name ?? t.inspector.personFieldNames[key] ?? key;

    /**
     * The resource types that count as rooms (Plan.md 86): not every church has the type "Raum". Null where the
     * master data cannot be read; `chosenRoomTypes` is the choice as stored – undefined = none made, the type "Raum" counts.
     */
    const masterdata = ref<ResourceMasterdata | null>(null);
    const resourceTypes = computed<ResourceTypeInfo[] | null>(() => (masterdata.value ? resourceTypesOf(masterdata.value) : null));

    const chosenRoomTypes = ref<number[] | undefined>(undefined);
    const roomTypeIds = computed(() => roomTypeIdsOf(masterdata.value, chosenRoomTypes.value));
    /** There are resources, but none counts as a room: no screen shows a room. */
    const roomTypeMissing = computed(() => !!masterdata.value?.resources?.length && !roomTypeIds.value.length);

    function grantableCalendars(ids: number[]): number[] {
        return grantable(ids, data.publicCalendarIds, releasedCalendars.value);
    }

    function computePlan(): void {
        plan.value = null;
        planProblem.value = null;
        if (demo.value) {
            planProblem.value = t.setup.plan.demo;
            return;
        }
        if (!data.catalog) {
            planProblem.value = t.setup.plan.catalog;
            return;
        }
        const keys = Object.keys(CATEGORIES) as CategoryKey[];
        if (keys.some((k) => data.categories[k] === undefined)) {
            planProblem.value = t.setup.plan.categories;
            return;
        }
        try {
            plan.value = planProvisioning(planInput());
        } catch (e) {
            planProblem.value = explain(e);
        }
    }

    /** What the plan is made from; `people` overrides the group's state – creating the own group on request plans it as new next to existing groups. */
    function planInput(people?: 'new', musician?: 'new'): PlanInput {
        return {
            catalog: data.catalog!,
            moduleKey: EXTENSION_KEY,
            categories: data.categories as Record<CategoryKey, number> & { status?: number; drafts?: number; changelog?: number },
            // „Infoscreen-People" exists only on request: the one the settings name, or none.
            peopleGroupId: people ?? (peopleGroupId.value ?? undefined),
            wikiCategoryId: data.wikiCategoryId,
            roomIds: data.rooms.map((r) => r.id),
            usedRoomIds: data.usedRoomIds,
            appointmentRooms: data.appointmentRooms,
            serviceCalendarIds: grantableCalendars(data.serviceCalendarIds),
            agendaCalendarIds: grantableCalendars(data.agendaCalendarIds),
            agendaServiceGroupIds: grantableServiceGroups(data.agendaServiceGroupIds, data.serviceGroupList),
            songsheet: data.songsheetInUse,
            rehearsalScreens: rehearsalScreenIds.value.length > 0,
            clickScreens: clickScreenIds.value.length > 0,
            screenCalendarIds: releasedCalendars.value,
            peopleGroupIds: releasedPeopleGroups.value,
            controlCategoryId: data.controlCategoryId ?? undefined,
            musicianGroupId: musician ?? (musicianGroupId.value ?? undefined),
        };
    }

    /** The assistant's fields of the settings as this page has them. */
    function assistantFields(): Partial<SettingsFields> {
        return {
            designerGroupId: selected.designer ?? undefined,
            deviceGroupId: selected.device ?? undefined,
            peopleGroupId: peopleGroupId.value ?? undefined,
            peopleDeviceIds: peopleGroupId.value === null ? undefined : peopleDeviceIds.value,
            musicianGroupId: musicianGroupId.value ?? undefined,
            musicianSourceGroupIds: musicianGroupId.value !== null && musicianSourceGroupIds.value.length ? musicianSourceGroupIds.value : undefined,
            createdGroupIds: createdGroupIds.value.length ? createdGroupIds.value : undefined,
            createdGroupTypeId: createdGroupIds.value.length ? (createdTypeId.value ?? undefined) : undefined,
            createdWikiCategoryId: createdWikiCategoryId.value ?? undefined,
        };
    }
    /** Those fields as read or last saved: only what differs from them is written (see `changedFields`). */
    let knownFields: Partial<SettingsFields> = {};

    /** The fields as they are now count as stored: after reading, before anyone changes one. */
    function rememberFields(): void {
        knownFields = assistantFields();
    }

    /** Saves `changes` over the stored settings, read fresh – what they do not name stays (see `settingsToSave`). By default what changed of the assistant's fields. */
    async function persistSettings(changes?: Partial<SettingsFields>): Promise<void> {
        const current = await data.repository!.loadSettings();
        const groupsNow = { ...selected };
        const fields = assistantFields();
        await data.repository!.saveSettings(settingsToSave(current, changes ?? changedFields(knownFields, fields, current)));
        if (changes) {
            Object.assign(knownFields, changes);
            return;
        }
        knownFields = fields;
        Object.assign(savedGroups, groupsNow);
    }

    /** A failed save of the settings: 401 and 403 name the missing module right instead of the bare status. */
    function explainSave(e: unknown): string {
        const status = httpStatus(e);
        return status === 401 || status === 403 ? t.setup.settingsNotSaved401 : explain(e);
    }

    /** The api of the assistant, with a refusal of a locked right named by the right (Plan.md 110). */
    function lockAwareApi(): ProvisionApi {
        return withLockNames(churchToolsProvisionApi, (id) => data.catalog?.name(id));
    }

    function explain(e: unknown): string {
        if (e instanceof LockedPermissionError) return e.message;
        if (httpStatus(e) === 403) {
            return t.setup.rightsOfOthers;
        }
        return serverMessage(e) ?? failureReason(e);
    }

    return {
        page,
        groups,
        selected,
        error,
        savedGroups,
        data,
        settingsWritable,
        admin,
        settingsLoaded,
        screens,
        wikiCategory,
        wikiBusy,
        wikiError,
        demo,
        plan,
        planProblem,
        createdGroupIds,
        peopleGroupId,
        musicianGroupId,
        musicianSourceGroupIds,
        rehearsalScreenIds,
        rehearsalPlaylistIds,
        clickScreenIds,
        hasControlCategory,
        peopleDeviceIds,
        orphanPeopleId,
        groupPermissions,
        groupTypes,
        chosenTypeId,
        createdTypeId,
        abilities,
        typeName,
        chosenTypeName,
        createdWikiCategoryId,
        assistant,
        groupNameById,
        wikiMissing,
        wikiCategoryIdKnown,
        foreignGroups,
        releasedCalendars,
        releasedPeopleGroups,
        releasedPersonFields,
        personFieldInfo,
        securityLevels,
        personFieldsFailed,
        personFieldName,
        masterdata,
        resourceTypes,
        chosenRoomTypes,
        roomTypeIds,
        roomTypeMissing,
        toggleWikiMenu,
        abilityHint,
        groupName,
        loadPersonFields,
        computePlan,
        planInput,
        rememberFields,
        persistSettings,
        explainSave,
        lockAwareApi,
        explain,
    };
}

export type SetupCore = ReturnType<typeof useSetupCore>;
