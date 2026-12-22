<script setup lang="ts">
import { churchtoolsClient } from '@churchtools/churchtools-client';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { EXTENSION_KEY } from '../config';
import { t } from '../i18n/designer';
import BusyNote from '../designer/BusyNote.vue';
import Icon, { type IconName } from '../designer/Icon.vue';
import ModulePage from '../designer/ModulePage.vue';
import PageHeader from '../designer/PageHeader.vue';
import SelectMenu from '../designer/SelectMenu.vue';
import { fetchCalendars, fetchPersonFields, fetchPublicCalendars, fetchResourceMasterdata, fetchSecurityLevels, fetchServiceGroups, fetchServices, type Calendar, type PersonFieldInfo, type SecurityLevel } from '../ct/api';
import { serviceChoices, type ServiceGroupResponse, type ServiceInfo } from '../appointments/services';
import { currentPerson, displayName, httpStatus, instanceBaseUrl, personUrl, serverMessage } from '../ct/client';
import { controlUrl, playerUrl } from '../designer/player-url';
import QrCode from '../designer/QrCode.vue';
import { CONTROL_CATEGORY } from '../agenda/control';
import { GROUP_RIGHT_NAMES, settingsAbilities, type GroupPermissions, type SettingsButton } from '../setup/abilities';
import RefreshRightsDialog from '../designer/RefreshRightsDialog.vue';
import RemoveSetupDialog, { type DeviceAccountInfo, type RemoveGroupInfo } from '../designer/RemoveSetupDialog.vue';
import { createCategory, pickCategory, setCategoryInMenu, wikiRestoreLogLine, WIKI_CATEGORY_NAME, type WikiCategory } from '../media/wiki';
import { ValueTooLargeError } from '../model/read';
import { LEGACY_PERSON_FIELD_KEYS, type ScreenDoc } from '../model/schema';
import { offeredPersonFields } from '../groups/person-fields';
import { withDeviceLogin } from '../player/device-login';
import { resourceTypesOf, roomTypeIdsOf, roomsOf, type ResourceMasterdata, type ResourceTypeInfo, type RoomInfo } from '../rooms/normalize';
import { grantableCalendars as grantable } from '../setup/calendars';
import { grantableServiceGroups } from '../setup/service-groups';
import { loadAuthCatalog, type AuthCatalog } from '../setup/catalog';
import { setRightsPending } from '../setup/pending';
import { bindingLocks, LockedPermissionError, readLocks, withLockNames } from '../setup/locks';
import { AUTH, checkDesignerGroup, checkDeviceGroup, devicesPersonReach, groupChecks, memberHoldings, type Check, type Grant, type RequiredRight } from '../setup/checks';
import {
    canManagePermissions,
    canViewWiki,
    churchToolsProvisionApi,
    deleteGroup,
    loadGroupPermissions,
    loadGroupTypes,
    groupMemberNames,
    loadGroupRights,
    loadGroups,
    loadPersonGrants,
    loadRightOrigins,
    loadMemberFieldLevels,
    personGroupIds,
    personGroups,
    type GroupSummary,
} from '../setup/load';
import { catalogOutdated, releasedWithoutSheet } from '../setup/rehearsal-catalog';
import { releasedClickScreens, releasedRehearsalScreens, changedFields, settingsToSave, type SettingsFields } from '../setup/settings-doc';
import { churchToolsMusicianApi, provisionMusicians, updateMusicianSources } from '../setup/musicians';
import { wikiCategoryCreation } from '../setup/wiki-creation';
import { createDeviceLogin } from '../setup/device-token';
import {
    devicePasswordRecommendationLogLine,
    GROUP_NAMES,
    defaultGroupTypeId,
    planProvisioning,
    plannedLocked,
    provision,
    provisionPeople,
    completePeople,
    orphanPeopleGroup,
    applyRefresh,
    readRefresh,
    applyPeopleRelease,
    refreshIsEmpty,
    refreshLogLine,
    type RefreshState,
    REMOVE_SETUP_NEXT_STEPS_LOG_LINE,
    removeCreatedGroups,
    type GrantSpec,
    type GroupSpec,
    type GroupTypeChoice,
    type PlanInput,
    type ProvisionApi,
} from '../setup/provision';
import { isAdministrator } from '../designer/administrator';
import { maySaveSettings, type ModulePermissions } from '../designer/rights';
import { useConfirm } from '../designer/useConfirm';
import { getRepository } from '../store/backend';
import ScreenSettingsDialog from '../designer/ScreenSettingsDialog.vue';
import { CATEGORIES, STATUS_CATEGORY, type CategoryKey, type ScreenRepository } from '../store/screen-repository';
import { CHANGELOG_CATEGORY } from '../store/changelog';
import { DRAFTS_CATEGORY } from '../store/drafts';

const { confirm, notice } = useConfirm();
const router = useRouter();

type Side = 'designer' | 'device';

/**
 * One component, four addresses (Plan.md 36): what the page shows follows
 * from the route name instead of splitting it into sub-components. `RouterView`
 * keeps the same instance across all four routes, so `onMounted` loads once,
 * whichever page one starts on or moves to.
 */
const route = useRoute();
type SetupPage = 'overview' | 'groups' | 'tv' | 'wiki' | 'services' | 'rooms' | 'calendars' | 'people' | 'musicians';
const page = computed<SetupPage>(() => {
    switch (route.name) {
        case 'setup-groups':
            return 'groups';
        case 'setup-tv':
            return 'tv';
        case 'setup-wiki':
            return 'wiki';
        case 'setup-services':
            return 'services';
        case 'setup-rooms':
            return 'rooms';
        case 'setup-calendars':
            return 'calendars';
        case 'setup-people':
            return 'people';
        case 'setup-musicians':
            return 'musicians';
        default:
            return 'overview';
    }
});
const HEADERS: Record<SetupPage, { icon: IconName; title: string; intro: string }> = {
    overview: {
        icon: 'settings',
        title: t.common.settings,
        intro: t.setup.overview.intro,
    },
    groups: {
        icon: 'lock',
        title: t.setup.groups.title,
        intro: t.setup.groups.intro,
    },
    tv: {
        icon: 'link',
        title: t.setup.tv.title,
        intro: t.setup.tv.intro,
    },
    wiki: {
        icon: 'image',
        title: t.setup.wiki.title,
        intro: t.setup.wiki.intro,
    },
    services: {
        icon: 'person',
        title: t.setup.services.title,
        intro: t.setup.services.intro,
    },
    rooms: {
        icon: 'door',
        title: t.setup.rooms.title,
        intro: t.setup.rooms.intro,
    },
    calendars: {
        icon: 'calendar',
        title: t.setup.calendars.title,
        intro: t.setup.calendars.intro,
    },
    people: {
        icon: 'people',
        title: t.setup.peopleGroups.title,
        intro: t.setup.peopleGroups.intro,
    },
    musicians: {
        icon: 'music',
        title: t.setup.musicians.title,
        intro: t.setup.musicians.intro,
    },
};
const header = computed(() => HEADERS[page.value]);

const groups = ref<GroupSummary[]>([]);
const selected = reactive<Record<Side, number | null>>({ designer: null, device: null });
const checks = reactive<Record<Side, Check[] | null>>({ designer: null, device: null });
const busy = reactive<Record<Side, boolean>>({ designer: false, device: false });
const error = ref<string | null>(null);
/** The groups as stored – the choice above may differ until „Speichern". */
const savedGroups = reactive<Record<Side, number | null>>({ designer: null, device: null });

let repository: ScreenRepository | null = null;
let wikiCategoryId: number | null = null;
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
        wikiError.value = e instanceof Error ? e.message : String(e);
    } finally {
        wikiBusy.value = false;
    }
}
let calendars: Calendar[] = [];
/** The calendars the public user sees – "public" (Plan.md 73, G53). */
let publicCalendarIds: number[] = [];
let usedCalendarIds: number[] = [];
/** Rooms the administrator sees; empty when the master data is unreadable – the page runs on (G45). */
let rooms: RoomInfo[] = [];
let usedRoomIds: number[] = [];
/** A block shows the rooms of its appointments (Plan.md 50). */
let appointmentRooms = false;
/** The calendars of the blocks that show services (Plan.md 51). */
let serviceCalendarIds: number[] = [];
/** The calendars of the blocks "Ablauf" (Plan.md 118). */
let agendaCalendarIds: number[] = [];
/** The service groups whose notes the blocks "Ablauf" show, not the open ones, and what the administrator sees of them (Plan.md 119). */
let agendaServiceGroupIds: number[] = [];
let serviceGroupList: ServiceGroupResponse[] = [];
/** A screen shows a video (Plan.md 52). */
let videoInUse = false;
/** A slide shows the block "Personen" (Plan.md 112). */
let peopleInUse = false;
/** A slide shows the block "Liedblatt" (Plan.md 121). */
let songsheetInUse = false;
/** The id of the category `steuerung` (Plan.md 121 E); null while there is none or this person cannot see it. */
let controlCategoryId: number | null = null;
let catalog: AuthCatalog | null = null;
/** Names of the wiki areas by id, to name what a device sees beyond its own (Plan.md 94 B). */
let wikiNames = new Map<number, string>();
/** `status` is the category of the signs of life (Plan.md 59), no required one: the plan takes it when it is there. */
/** `drafts` likewise (Plan.md 79): the designers' drafts, which a device never gets rights on. */
let categories: Partial<Record<CategoryKey, number>> & { status?: number; drafts?: number; changelog?: number } = {};

/** The setup assistant (Plan.md, 9): what it would do, and what it did. */
const demo = ref(false);
const plan = ref<GroupSpec[] | null>(null);
const planProblem = ref<string | null>(null);
const createdGroupIds = ref<number[]>([]);
/** The group "Infoscreen-People" of the block "Personen" (Plan.md 112), from the settings; null for installations from before. */
const peopleGroupId = ref<number | null>(null);
/** The group "Infoscreen-Musiker" (Plan.md 121 E3), from the settings; null while there is none. */
const musicianGroupId = ref<number | null>(null);
/** The band groups whose members the automatic membership puts into it, as stored, and the choice on the page until „Speichern". */
const musicianSourceGroupIds = ref<number[]>([]);
const draftMusicianSources = ref<number[]>([]);
/** Who is in "Infoscreen-Musiker" now – the page names them, so that it is plain which group holds the rights; null until read. */
const musicianMembers = ref<string[] | null>(null);
async function loadMusicianMembers(): Promise<void> {
    const groupId = musicianGroupId.value;
    if (groupId === null || page.value !== 'musicians') return;
    musicianMembers.value = await groupMemberNames(groupId)
        .then((members) => members.map((m) => m.name).sort((a, b) => a.localeCompare(b, 'de')))
        .catch(() => null);
}
watch([page, musicianGroupId], () => void loadMusicianMembers(), { immediate: true });
/** Whether this person may "Personen verwalten" – the automatic membership needs it; `undefined` while unknown. */
const personsAllowed = ref<boolean | undefined>(undefined);
/** What the last run on the page „Musiker" reported. */
/**
 * The release for the rehearsal override (Plan.md 125 A): screens and rehearsal presentations the musicians may choose from the phone, as
 * stored, and the choice on the page until „Speichern“. The presentations are read when the page opens – they take two reads.
 */
const rehearsalScreenIds = ref<string[]>([]);
const rehearsalPlaylistIds = ref<string[]>([]);
const draftRehearsalScreens = ref<string[]>([]);
const draftRehearsalPlaylists = ref<string[]>([]);
/** The screens released for the click steering (Plan.md 124 B), as stored, and the choice on the page until „Speichern“. */
const clickScreenIds = ref<string[]>([]);
const draftClickScreens = ref<string[]>([]);
/** The presentations with a rehearsal sheet (`isRehearsalSheet`); null until read. */
const rehearsalPlaylists = ref<{ id: string; name: string }[] | null>(null);
/** Names of the released presentations that have lost their rehearsal sheet (Plan.md 135 D); they fall out of the release, the page warns. */
const releasedNoSheet = ref<string[]>([]);
/** `controlCategoryId` is no ref: this is set with it. */
const hasControlCategory = ref(false);
const musicianRun = reactive({ ran: false, log: [] as string[], error: null as string | null });
/** The person ids of the device accounts in that group, from the settings: the player leaves them out of the cards (schema 1.52). */
const peopleDeviceIds = ref<number[]>([]);
/** Whether this person may save the settings (module right on the category); `undefined` while unknown – then nothing is blocked. */
const settingsWritable = ref<boolean | undefined>(undefined);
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
/** What the last „Eigene Gruppe" run reported – kept apart, so the page „Personen auf Bildschirmen" does not repeat an assistant run of the other page. */
const peopleOwn = reactive({ ran: false, log: [] as string[], error: null as string | null });
function keepPeopleOwn(): void {
    peopleOwn.ran = true;
    peopleOwn.log = [...assistant.log];
    peopleOwn.error = assistant.error;
}

/**
 * Members of a group, as `check()` already loaded it while checking designers
 * or devices – reused by the removal dialog instead of a fetch of its
 * own. Unknown for a created group that is neither side's current choice.
 */
const groupMemberCounts = reactive<Record<number, number>>({});
const removeDialog = ref<{ groups: RemoveGroupInfo[]; ownMemberOf: string[]; deviceAccounts: DeviceAccountInfo[]; deviceGroupName: string } | null>(null);

/** A side's group by its current name – it may have been renamed (Plan.md 84); the assistant's name until the list is there. */
function groupName(side: Side): string {
    return groups.value.find((g) => g.id === savedGroups[side])?.name ?? GROUP_NAMES[side];
}

/** Groups under the assistant's names that it did not create: it never takes them over. */
const wikiMissing = computed(() => plan.value !== null && wikiCategoryIdKnown.value === false);
const wikiCategoryIdKnown = ref(true);

const foreignGroups = computed(() =>
    groups.value.filter(
        (g) => Object.values(GROUP_NAMES).includes(g.name as never) && !createdGroupIds.value.includes(g.id) && g.id !== orphanPeopleId.value,
    ),
);

const NOT_MODULE: number[] = [AUTH.calendarView, AUTH.resourceView, AUTH.eventsView, AUTH.eventView, AUTH.agendaView, AUTH.wikiView, AUTH.wikiCategoryView, AUTH.wikiCategoryEdit, AUTH.groupWithMembersView, AUTH.memberFieldsView, AUTH.songCategoryView];

/** Rights a side must not hold – what the assistant takes back (Plan.md, F). */
function forbiddenRights(side: Side): RequiredRight[] | null {
    return plan.value?.find((g) => g.key === side)?.forbidden ?? null;
}

/** The module rights a side needs – exactly what the assistant grants, so both agree. */
function moduleRights(side: Side): RequiredRight[] | null {
    const spec = plan.value?.find((g) => g.key === side);
    // The rights on the category `steuerung` are named in their own check (`controlRights`).
    const isControl = (g: GrantSpec): boolean => controlCategoryId !== null && g.dataId?.length === 1 && g.dataId[0] === controlCategoryId;
    return spec ? spec.grants.filter((g) => !NOT_MODULE.includes(g.authId) && !isControl(g)) : null;
}

function grantableCalendars(ids: number[]): number[] {
    return grantable(ids, publicCalendarIds, releasedCalendars.value);
}

function computePlan(): void {
    plan.value = null;
    planProblem.value = null;
    if (demo.value) {
        planProblem.value = t.setup.plan.demo;
        return;
    }
    if (!catalog) {
        planProblem.value = t.setup.plan.catalog;
        return;
    }
    const keys = Object.keys(CATEGORIES) as CategoryKey[];
    if (keys.some((k) => categories[k] === undefined)) {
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
        catalog: catalog!,
        moduleKey: EXTENSION_KEY,
        categories: categories as Record<CategoryKey, number> & { status?: number; drafts?: number; changelog?: number },
        // „Infoscreen-People" exists only on request: the one the settings name, or none.
        peopleGroupId: people ?? (peopleGroupId.value ?? undefined),
        wikiCategoryId,
        roomIds: rooms.map((r) => r.id),
        usedRoomIds,
        appointmentRooms,
        serviceCalendarIds: grantableCalendars(serviceCalendarIds),
        agendaCalendarIds: grantableCalendars(agendaCalendarIds),
        agendaServiceGroupIds: grantableServiceGroups(agendaServiceGroupIds, serviceGroupList),
        songsheet: songsheetInUse,
        rehearsalScreens: rehearsalScreenIds.value.length > 0,
        clickScreens: clickScreenIds.value.length > 0,
        screenCalendarIds: releasedCalendars.value,
        peopleGroupIds: releasedPeopleGroups.value,
        controlCategoryId: controlCategoryId ?? undefined,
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

/** Saves `changes` over the stored settings, read fresh – what they do not name stays (see `settingsToSave`). By default what changed of the assistant's fields. */
async function persistSettings(changes?: Partial<SettingsFields>): Promise<void> {
    const current = await repository!.loadSettings();
    const groupsNow = { ...selected };
    const fields = assistantFields();
    await repository!.saveSettings(settingsToSave(current, changes ?? changedFields(knownFields, fields, current)));
    if (changes) {
        Object.assign(knownFields, changes);
        return;
    }
    knownFields = fields;
    Object.assign(savedGroups, groupsNow);
}

/** The services an administrator may allow (Plan.md 58): null until loaded or where they cannot be. */
const serviceList = ref<ServiceInfo[] | null>(null);
const servicesFailed = ref(false);
/** As stored; `draftServices` is the choice on the page until „Speichern". */
const allowedServices = ref<number[]>([]);
const draftServices = ref<number[]>([]);
let servicesRequested = false;
/** Most services the settings hold – the schema's limit. */
const ALLOWED_SERVICES_MAX = 50;

async function loadServices(): Promise<void> {
    if (servicesRequested || !repository) return;
    servicesRequested = true;
    try {
        // Its own reads, so a failure elsewhere on the page (the wiki, say) does not stop it; unreadable settings must not save over them.
        const [list, serviceGroups, settings] = await Promise.all([fetchServices(), fetchServiceGroups(), repository.loadSettings()]);
        allowedServices.value = settings?.allowedServiceIds ?? [];
        draftServices.value = [...allowedServices.value];
        serviceList.value = serviceChoices(list, serviceGroups);
    } catch {
        servicesFailed.value = true;
    }
}

/** Releasing asks first: names go public (Plan.md 58). Saved with „Speichern", like every choice here. */
async function toggleAllowedService(id: number, on: boolean, box: HTMLInputElement): Promise<void> {
    if (!serviceList.value) return;
    if (on) {
        const name = serviceList.value.find((s) => s.id === id)?.name ?? t.setup.services.fallbackName(id);
        if (!(await confirm({ message: t.setup.services.confirm(name), confirmLabel: t.setup.services.release }))) {
            box.checked = false;
            return;
        }
    }
    draftServices.value = on ? [...draftServices.value, id] : draftServices.value.filter((a) => a !== id);
}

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
/** The choice on the page until „Speichern"; it starts as what counts now. */
const draftRoomTypes = ref<number[]>([]);
const roomTypesFailed = ref(false);
/** The choice is read: until then the overview shows no mark. */
const roomTypesKnown = ref(false);
let roomTypesRequested = false;

/** Its own reads, like the services: a failure elsewhere on the page (the wiki, say) stops neither the choice nor its mark. */
async function loadRoomTypes(): Promise<void> {
    if (roomTypesRequested || !repository) return;
    roomTypesRequested = true;
    try {
        const [resources, settings] = await Promise.all([fetchResourceMasterdata(), repository.loadSettings()]);
        masterdata.value = resources;
        chosenRoomTypes.value = settings?.roomTypeIds;
        draftRoomTypes.value = [...roomTypeIds.value];
        roomTypesKnown.value = true;
    } catch {
        roomTypesFailed.value = true;
    }
}

function toggleRoomType(id: number, on: boolean): void {
    draftRoomTypes.value = on ? [...draftRoomTypes.value, id] : draftRoomTypes.value.filter((a) => a !== id);
}

/**
 * The non-public calendars an administrator may release for screens (Plan.md 85 b): the ones the administrator sees and the public
 * user does not. Null until loaded. `releasedCalendars` is the release as stored – only calendars that still exist and are not public –
 * and `draftCalendars` the choice on the page until „Speichern".
 */
const internalCalendars = ref<Calendar[] | null>(null);
const releasedCalendars = ref<number[]>([]);
const draftCalendars = ref<number[]>([]);
/** Most calendars the settings hold – the schema's limit. */
const RELEASED_CALENDARS_MAX = 50;

function toggleReleasedCalendar(id: number, on: boolean): void {
    draftCalendars.value = on ? [...draftCalendars.value, id] : draftCalendars.value.filter((a) => a !== id);
}

/**
 * The existing groups an administrator releases for the block "Personen" (Plan.md 112, Stück 2a), besides "Infoscreen-People".
 * `releasedPeopleGroups` is the release as stored – only groups that still exist – and `draftPeopleGroups` the choice on the page
 * until „Speichern". The groups of the assistant itself are no candidates: the device group and the people group are its own.
 */
const releasedPeopleGroups = ref<number[]>([]);
const draftPeopleGroups = ref<number[]>([]);
/** Most groups the settings hold – the schema's limit. */
const RELEASED_GROUPS_MAX = 50;
/** The groups that can still be released: not the assistant's own, not released yet. */
const releasableGroups = computed(() =>
    groups.value.filter((g) => !createdGroupIds.value.includes(g.id) && g.id !== peopleGroupId.value && !draftPeopleGroups.value.includes(g.id)),
);
const groupNameById = (id: number): string => groups.value.find((g) => g.id === id)?.name ?? t.setup.groupFallback(id);
function releasePeopleGroup(value: string | number): void {
    const id = Number(value);
    if (!Number.isInteger(id) || draftPeopleGroups.value.includes(id) || draftPeopleGroups.value.length >= RELEASED_GROUPS_MAX) return;
    draftPeopleGroups.value = [...draftPeopleGroups.value, id];
}
function withdrawPeopleGroup(id: number): void {
    draftPeopleGroups.value = draftPeopleGroups.value.filter((g) => g !== id);
}

/**
 * The person fields an administrator releases for the block "Personen" (Plan.md 112, Stück 3). `releasedPersonFields` is the release
 * as stored, `draftPersonFields` the choice on the page until „Speichern". `personFieldInfo` is what the instance says about the
 * fields (`GET /fields`), `securityLevels` its security levels (`GET /securitylevels`), both read once per visit. Listed is every field
 * `offeredPersonFields` names (Plan.md 115); it can be ticked if it lies in a security level the devices see (G73) – the administrator
 * gives that level in ChurchTools, the assistant does not.
 */
const releasedPersonFields = ref<string[]>([]);
const draftPersonFields = ref<string[]>([]);
const personFieldInfo = ref<PersonFieldInfo[] | null>(null);
const securityLevels = ref<SecurityLevel[] | null>(null);
const personFieldsFailed = ref(false);
let personFieldsLoad: Promise<void> | null = null;

/** The fields and the levels, read once; both come or none (then `personFieldsFailed`). Resolves also on failure. */
function loadPersonFields(): Promise<void> {
    if (!repository) return Promise.resolve();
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

/**
 * The security level the devices of the device group reach with „Personendaten sehen“: what each device holds, the smallest of all.
 * Set by the device check; null until a group is chosen and checked. Without device accounts the default role of the group counts.
 */
const deviceHoldings = ref<{ grants: Grant[]; personLevels?: { groupId: number; level: number }[] | null }[] | null>(null);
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
const personFieldName = (key: string): string => personFieldInfo.value?.find((f) => f.key === key)?.name ?? t.inspector.personFieldNames[key] ?? key;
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
/** The draft in the order of the list. */
const orderedDraftFields = (): string[] => personFieldRows.value.filter((row) => row.checked).map((row) => row.key);
function togglePersonField(key: string, on: boolean): void {
    draftPersonFields.value = on ? [...draftPersonFields.value, key] : draftPersonFields.value.filter((k) => k !== key);
}
const sameKeys = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((k) => b.includes(k));

/** The same ids, in any order. */
const sameIds = (a: number[], b: number[]): boolean => a.length === b.length && a.every((id) => b.includes(id));
const sortedIds = (ids: Iterable<number>, known: Set<number>): number[] => [...new Set(ids)].filter((id) => known.has(id)).sort((a, b) => a - b);

/**
 * The pages with a choice save like the design page (2026-10-15): the choice waits for „Speichern" in the
 * head, „Verwerfen" brings back what is stored. Before, groups waited for a button below, services and rooms
 * saved at every click.
 */
type FormPage = 'groups' | 'services' | 'rooms' | 'calendars' | 'people' | 'musicians';
const FORM_PAGES: SetupPage[] = ['groups', 'services', 'rooms', 'calendars', 'people', 'musicians'];
const formPage = computed<FormPage | null>(() => (FORM_PAGES.includes(page.value) ? (page.value as FormPage) : null));
const formState = ref<'idle' | 'saving' | 'saved'>('idle');

function dirtyOf(form: FormPage): boolean {
    switch (form) {
        case 'groups':
            return selected.designer !== savedGroups.designer || selected.device !== savedGroups.device;
        case 'services':
            return !!serviceList.value && !sameIds(draftServices.value, allowedServices.value);
        case 'rooms':
            return !!masterdata.value && !sameIds(draftRoomTypes.value, roomTypeIds.value);
        case 'calendars':
            return !!internalCalendars.value && !sameIds(draftCalendars.value, releasedCalendars.value);
        case 'people':
            return settingsLoaded.value && (!sameIds(draftPeopleGroups.value, releasedPeopleGroups.value) || !sameKeys(draftPersonFields.value, releasedPersonFields.value));
        case 'musicians':
            // Before the group exists the choice waits for „Musikergruppe anlegen“, not for „Speichern“.
            return (musicianGroupId.value !== null && !sameIds(draftMusicianSources.value, musicianSourceGroupIds.value)) || rehearsalDirty();
    }
}
const formDirty = computed(() => (formPage.value ? dirtyOf(formPage.value) : false));
const anyDirty = (): boolean => FORM_PAGES.some((form) => dirtyOf(form as FormPage));

function discardForm(form: FormPage): void {
    if (form === 'groups') {
        const changed = (['designer', 'device'] as const).filter((side) => selected[side] !== savedGroups[side]);
        Object.assign(selected, savedGroups);
        for (const side of changed) void check(side);
    } else if (form === 'services') {
        draftServices.value = [...allowedServices.value];
    } else if (form === 'calendars') {
        draftCalendars.value = [...releasedCalendars.value];
    } else if (form === 'people') {
        draftPeopleGroups.value = [...releasedPeopleGroups.value];
        draftPersonFields.value = [...releasedPersonFields.value];
    } else if (form === 'musicians') {
        draftMusicianSources.value = [...musicianSourceGroupIds.value];
        draftRehearsalScreens.value = [...rehearsalScreenIds.value];
        draftRehearsalPlaylists.value = [...rehearsalPlaylistIds.value];
        draftClickScreens.value = [...clickScreenIds.value];
    } else {
        draftRoomTypes.value = [...roomTypeIds.value];
    }
    if (formState.value !== 'saving') formState.value = 'idle';
}

/** What the plan grants, and the rooms it reads – compared around a save, so a change the groups need new rights for says so. */
const rightsSignature = (): string => JSON.stringify({ plan: plan.value, rooms: rooms.map((r) => r.id) });

async function saveForm(): Promise<void> {
    const form = formPage.value;
    if (!form || !repository || formState.value === 'saving') return;
    // Releasing person fields asks first: the device reads all fields up to its security level (Plan.md 112, Stück 3, G71, G73).
    if (form === 'people' && draftPersonFields.value.length && !sameKeys(draftPersonFields.value, releasedPersonFields.value)) {
        const names = draftPersonFields.value.map(personFieldName).join(', ');
        const reach = deviceReach.value;
        const level = typeof reach === 'number' ? levelName(reach) : '?';
        if (!(await confirm({ message: t.setup.personFields.confirm(names, level), confirmLabel: t.setup.personFields.release }))) return;
    }
    formState.value = 'saving';
    error.value = null;
    const before = rightsSignature();
    let rightsNotice: string | null = null;
    try {
        if (form === 'groups') {
            await persistSettings();
        } else if (form === 'services' && serviceList.value) {
            const next = sortedIds(draftServices.value, new Set(serviceList.value.map((s) => s.id)));
            await persistSettings({ allowedServiceIds: next });
            allowedServices.value = next;
            draftServices.value = [...next];
        } else if (form === 'rooms' && masterdata.value && resourceTypes.value) {
            const next = sortedIds(draftRoomTypes.value, new Set(resourceTypes.value.map((type) => type.id)));
            await persistSettings({ roomTypeIds: next });
            chosenRoomTypes.value = next;
            draftRoomTypes.value = [...next];
            // Other rooms need other rights: plan and check anew.
            rooms = roomsOf(masterdata.value, next);
            computePlan();
            void Promise.all([check('designer'), check('device')]);
        } else if (form === 'calendars' && internalCalendars.value) {
            // A calendar that is gone or has become public leaves the release without a word.
            const next = sortedIds(draftCalendars.value, new Set(internalCalendars.value.map((c) => c.id)));
            await persistSettings({ screenCalendarIds: next });
            releasedCalendars.value = next;
            draftCalendars.value = [...next];
            // Other calendars need other rights: plan and check anew.
            computePlan();
            void Promise.all([check('designer'), check('device')]);
        } else if (form === 'musicians') {
            if (musicianGroupId.value !== null && !sameIds(draftMusicianSources.value, musicianSourceGroupIds.value)) await saveMusicianSources();
            if (rehearsalDirty()) {
                await saveRehearsal();
                // Other screens need other rights: plan and check anew.
                computePlan();
                void Promise.all([check('designer'), check('device')]);
            }
        } else if (form === 'people' && settingsLoaded.value) {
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
                    rightsNotice = t.setup.peopleGroups.rightsFailed(explain(e));
                }
            }
            void check('device');
        }
        formState.value = 'saved';
    } catch (e) {
        formState.value = 'idle';
        error.value = explainSave(e);
        return;
    }
    // The people page has set the rights in the same step; only a failure of that part needs a word.
    if (form === 'people') {
        if (rightsNotice) await notice(rightsNotice);
        return;
    }
    if (rightsSignature() !== before) await askForRights();
}

/** After a save that changes what the groups need: a question with the way there, not a line one may miss. */
async function askForRights(): Promise<void> {
    const canRefresh = createdGroupIds.value.length > 0 && assistant.allowed && !!plan.value && abilities.value.refresh.allowed && settingsWritable.value !== false;
    if (!canRefresh) {
        await notice(t.setup.rightsNeeded.byHand);
        return;
    }
    const now = await confirm({
        title: t.setup.rightsNeeded.title,
        message: t.setup.rightsNeeded.ask,
        confirmLabel: t.setup.rightsNeeded.now,
        cancelLabel: t.setup.rightsNeeded.later,
    });
    if (!now) return;
    // The log of „Rechte aktualisieren" stands on that page.
    if (page.value !== 'groups') await router.push({ name: 'setup-groups' });
    await updateRights();
}

watch(page, () => {
    if (formState.value === 'saved') formState.value = 'idle';
});

/**
 * Unsaved choices ask before they go – like the editor. Moving between the settings pages keeps them. A guard
 * of the router, not `onBeforeRouteLeave`: that one stays with the route this instance first showed.
 */
const removeLeaveGuard = router.beforeEach(async (to) => {
    // Between the settings pages the work goes on; leaving them while rights are set would leave them half done (user, 2026-11-26).
    if (assistant.running && !String(to.name ?? '').startsWith('setup')) {
        return await confirm({ message: t.setup.groups.leaveWhileWorking, confirmLabel: t.setup.groups.leaveAnyway, danger: true });
    }
    if (String(to.name ?? '').startsWith('setup') || !anyDirty()) return true;
    if (!(await confirm({ message: t.editor.discardChanges, confirmLabel: t.common.discard, danger: true }))) return false;
    for (const form of FORM_PAGES) discardForm(form as FormPage);
    return true;
});
function onBeforeUnload(event: BeforeUnloadEvent): void {
    if (anyDirty() || assistant.running) event.preventDefault();
}
window.addEventListener('beforeunload', onBeforeUnload);
onBeforeUnmount(() => {
    removeLeaveGuard();
    window.removeEventListener('beforeunload', onBeforeUnload);
});

async function runAssistant(): Promise<void> {
    const groupTypeId = chosenTypeId.value;
    if (groupTypeId === null) return;
    const question = t.setup.assistantRun.question(chosenTypeName.value, GROUP_NAMES.designer, GROUP_NAMES.device, GROUP_NAMES.people);
    if (!repository || !(await confirm({ message: question, confirmLabel: t.setup.groups.create }))) return;
    assistant.running = true;
    assistant.error = null;
    assistant.log = [];
    try {
        // Before anything is created, groups included: no second wiki area for one the administrator cannot see (Plan.md 55 B).
        const creation = wikiCategoryCreation({
            visibleCategoryId: wikiCategoryId,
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
            wikiCategoryId = wikiCategory.value.id;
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

/**
 * „Eigene Gruppe anlegen" (Plan.md 112, #259): „Infoscreen-People" is optional and made only on request, next to the two groups
 * of the assistant. Asks first, with what happens; then creates only that group, gives its default role the member-field right, puts the
 * devices in and gives the roles of the device group the right on the new group – nothing else is touched.
 */
async function addPeopleGroup(): Promise<void> {
    const typeId = createdTypeId.value ?? chosenTypeId.value;
    const deviceId = selected.device;
    if (!repository || !catalog || typeId === null || deviceId === null) return;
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

/** The band groups that can still be chosen: not the assistant's own (the musicians' group least of all), not chosen yet. */
const bandChoices = computed(() =>
    groups.value.filter((g) => !createdGroupIds.value.includes(g.id) && g.id !== musicianGroupId.value && !draftMusicianSources.value.includes(g.id)),
);
function addBandGroup(value: string | number): void {
    const id = Number(value);
    if (!Number.isInteger(id) || draftMusicianSources.value.includes(id) || draftMusicianSources.value.length >= RELEASED_GROUPS_MAX) return;
    draftMusicianSources.value = [...draftMusicianSources.value, id];
}
function removeBandGroup(id: number): void {
    draftMusicianSources.value = draftMusicianSources.value.filter((g) => g !== id);
}
/** The api of the assistant with the calls for the automatic membership. */
function musicianApi(): ProvisionApi & typeof churchToolsMusicianApi {
    return { ...lockAwareApi(), ...churchToolsMusicianApi };
}

/**
 * „Musikergruppe anlegen" (Plan.md 121 E3): asks first, with what happens; then creates only that group, gives it its rights and – with
 * "Personen verwalten" and band groups chosen – the rule of the automatic membership. A failure after the group exists is recorded all the same.
 */
async function addMusicianGroup(): Promise<void> {
    const typeId = createdTypeId.value ?? chosenTypeId.value;
    if (!repository || !catalog || typeId === null) return;
    let spec: GroupSpec[];
    try {
        spec = planProvisioning(planInput(undefined, 'new'));
    } catch (e) {
        musicianRun.ran = true;
        musicianRun.error = explain(e);
        musicianRun.log = [];
        return;
    }
    const sources = personsAllowed.value ? sortedIds(draftMusicianSources.value, new Set(groups.value.map((g) => g.id))) : [];
    const lines = [
        t.setup.musicians.createGroup(GROUP_NAMES.musician, typeName(typeId)),
        t.setup.musicians.grantRights,
        t.setup.musicians.postsOff(GROUP_NAMES.musician),
        sources.length ? t.setup.musicians.rule(sources.map(groupNameById).join(', ')) : personsAllowed.value ? t.setup.musicians.noSources : t.setup.musicians.ruleByHand,
    ];
    const message = `${lines.join('\n')}\n\n${t.setup.musicians.untouched}`;
    if (!(await confirm({ title: t.setup.musicians.createTitle, message, confirmLabel: t.setup.musicians.confirm }))) return;
    assistant.running = true;
    musicianRun.ran = false;
    musicianRun.error = null;
    musicianRun.log = [];
    try {
        const result = await provisionMusicians(spec, typeId, sources, personsAllowed.value === true, musicianApi());
        musicianRun.log = result.log;
        musicianRun.error = result.error;
        createdGroupIds.value = [...new Set([...createdGroupIds.value, ...Object.values(result.groupIds)])];
        if (result.groupIds.musician !== undefined) {
            musicianGroupId.value = result.groupIds.musician;
            createdTypeId.value = typeId;
            musicianSourceGroupIds.value = personsAllowed.value && !result.error ? sources : [];
            draftMusicianSources.value = [...musicianSourceGroupIds.value];
        }
        try {
            // Saved even after a failure: what was created must stay removable.
            await persistSettings();
        } catch (e) {
            musicianRun.error = explainSave(e);
        }
        groups.value = await loadGroups();
        computePlan();
        void check('device');
    } catch (e) {
        musicianRun.error = explain(e);
        musicianRun.log.push(t.setup.assistantRun.aborted(musicianRun.error));
    } finally {
        assistant.running = false;
        musicianRun.ran = true;
    }
}

const sameStrings = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id) => b.includes(id));

/** Whether the choice of screens or presentations for the rehearsal or of the click screens differs from the stored one – only where the page lets it be changed. */
function rehearsalDirty(): boolean {
    return (
        rehearsalReady.value &&
        (!sameStrings(draftRehearsalScreens.value, rehearsalScreenIds.value) ||
            !sameStrings(draftRehearsalPlaylists.value, rehearsalPlaylistIds.value) ||
            !sameStrings(draftClickScreens.value, clickScreenIds.value))
    );
}

/** The choice needs the musicians' group and the category `steuerung` (the list goes there), and the right to save the settings. */
const rehearsalReady = computed(() => musicianGroupId.value !== null && hasControlCategory.value && settingsWritable.value !== false);

const rehearsalScreenChoices = computed(() => screens.value.filter((sc) => !draftRehearsalScreens.value.includes(sc.id)).map((sc) => ({ value: sc.id, label: sc.name })));
const clickScreenChoices = computed(() => screens.value.filter((sc) => !draftClickScreens.value.includes(sc.id)).map((sc) => ({ value: sc.id, label: sc.name })));
const rehearsalPlaylistChoices = computed(() => (rehearsalPlaylists.value ?? []).filter((p) => !draftRehearsalPlaylists.value.includes(p.id)).map((p) => ({ value: p.id, label: p.name })));
/** Presentations with a rehearsal sheet that the musicians cannot choose yet. */
const unreleasedRehearsalPlaylists = computed(() => (rehearsalPlaylists.value ?? []).filter((p) => !draftRehearsalPlaylists.value.includes(p.id)).map((p) => p.name));
const screenNameById = (id: string): string => screens.value.find((sc) => sc.id === id)?.name ?? id;
const rehearsalPlaylistNameById = (id: string): string => rehearsalPlaylists.value?.find((p) => p.id === id)?.name ?? id;

function releaseRehearsalScreen(value: string | number): void {
    const id = String(value);
    if (draftRehearsalScreens.value.includes(id) || draftRehearsalScreens.value.length >= RELEASED_GROUPS_MAX) return;
    draftRehearsalScreens.value = [...draftRehearsalScreens.value, id];
}
function withdrawRehearsalScreen(id: string): void {
    draftRehearsalScreens.value = draftRehearsalScreens.value.filter((x) => x !== id);
}
function releaseClickScreen(value: string | number): void {
    const id = String(value);
    if (draftClickScreens.value.includes(id) || draftClickScreens.value.length >= RELEASED_GROUPS_MAX) return;
    draftClickScreens.value = [...draftClickScreens.value, id];
}
function withdrawClickScreen(id: string): void {
    draftClickScreens.value = draftClickScreens.value.filter((x) => x !== id);
}
function releaseRehearsalPlaylist(value: string | number): void {
    const id = String(value);
    if (draftRehearsalPlaylists.value.includes(id) || draftRehearsalPlaylists.value.length >= RELEASED_GROUPS_MAX) return;
    draftRehearsalPlaylists.value = [...draftRehearsalPlaylists.value, id];
}
function withdrawRehearsalPlaylist(id: string): void {
    draftRehearsalPlaylists.value = draftRehearsalPlaylists.value.filter((x) => x !== id);
}

async function loadRehearsalPlaylists(): Promise<void> {
    if (!repository || demo.value || page.value !== 'musicians' || rehearsalPlaylists.value) return;
    const read = await repository.listPlaylistsBySheet().catch((e: unknown) => {
        console.warn('Die Probenpräsentationen konnten nicht gelesen werden:', e);
        return null;
    });
    rehearsalPlaylists.value = read?.withSheet ?? null;
    // A presentation that is gone, or has lost its rehearsal sheet, leaves the release like a screen that is gone.
    const known = rehearsalPlaylists.value;
    if (read && known) {
        releasedNoSheet.value = releasedWithoutSheet([...new Set([...rehearsalPlaylistIds.value, ...draftRehearsalPlaylists.value])], read.all, known);
        const kept = (ids: string[]): string[] => ids.filter((id) => known.some((p) => p.id === id));
        rehearsalPlaylistIds.value = kept(rehearsalPlaylistIds.value);
        draftRehearsalPlaylists.value = kept(draftRehearsalPlaylists.value);
    }
    await keepRehearsalCatalog();
}

/**
 * The list for the musicians (Plan.md 135 D): where an administrator opens the page and a name or the set of screens and presentations no
 * longer fits the release, the list is written anew – only then, not at every opening. Once per visit; a failure is only logged.
 */
let catalogKept = false;
async function keepRehearsalCatalog(): Promise<void> {
    const known = rehearsalPlaylists.value;
    if (catalogKept || !repository || demo.value || admin.value !== true || !rehearsalReady.value || !known || !settingsLoaded.value) return;
    catalogKept = true;
    try {
        const wanted = {
            screens: screens.value.filter((sc) => rehearsalScreenIds.value.includes(sc.id)).map((sc) => ({ id: sc.id, name: sc.name })),
            playlists: known.filter((p) => rehearsalPlaylistIds.value.includes(p.id)),
            clickScreens: screens.value.filter((sc) => clickScreenIds.value.includes(sc.id)).map((sc) => ({ id: sc.id, name: sc.name })),
        };
        if (!catalogOutdated(await repository.readRehearsalCatalog(), wanted)) return;
        await repository.writeRehearsalCatalog({ kind: 'rehearsalCatalog', ...wanted, at: new Date().toISOString() });
    } catch (e) {
        console.warn('Die Liste der Musiker konnte nicht aktualisiert werden:', e);
    }
}
watch(page, () => void loadRehearsalPlaylists());

/**
 * Saves the release and writes the list with the names into `steuerung` (Plan.md 125 A): screens and presentations that are gone drop out.
 * The list goes first – the player trusts the settings, not the list, so a failure between the two does no harm and the page stays unsaved.
 */
async function saveRehearsal(): Promise<void> {
    if (!repository) return;
    const known = rehearsalPlaylists.value ?? (await repository.listRehearsalPlaylists());
    rehearsalPlaylists.value = known;
    const nextScreens = screens.value.filter((sc) => draftRehearsalScreens.value.includes(sc.id));
    const nextPlaylists = known.filter((p) => draftRehearsalPlaylists.value.includes(p.id));
    const nextClick = screens.value.filter((sc) => draftClickScreens.value.includes(sc.id));
    try {
        await repository.writeRehearsalCatalog({
            kind: 'rehearsalCatalog',
            screens: nextScreens.map((sc) => ({ id: sc.id, name: sc.name })),
            playlists: nextPlaylists.map((p) => ({ id: p.id, name: p.name })),
            clickScreens: nextClick.map((sc) => ({ id: sc.id, name: sc.name })),
            at: new Date().toISOString(),
        });
    } catch (e) {
        if (e instanceof ValueTooLargeError) throw new Error(t.setup.musicians.rehearsal.tooLarge);
        throw e;
    }
    await persistSettings({
        rehearsalScreenIds: nextScreens.length ? nextScreens.map((sc) => sc.id) : undefined,
        rehearsalPlaylistIds: nextPlaylists.length ? nextPlaylists.map((p) => p.id) : undefined,
        clickScreenIds: nextClick.length ? nextClick.map((sc) => sc.id) : undefined,
    });
    rehearsalScreenIds.value = nextScreens.map((sc) => sc.id);
    rehearsalPlaylistIds.value = nextPlaylists.map((p) => p.id);
    draftRehearsalScreens.value = [...rehearsalScreenIds.value];
    draftRehearsalPlaylists.value = [...rehearsalPlaylistIds.value];
    clickScreenIds.value = nextClick.map((sc) => sc.id);
    draftClickScreens.value = [...clickScreenIds.value];
}

/** „Speichern" on the page „Musiker": writes the rule anew and runs it, then keeps the band groups in the settings. Throws on failure. */
async function saveMusicianSources(): Promise<void> {
    const groupId = musicianGroupId.value;
    if (groupId === null) return;
    const next = sortedIds(draftMusicianSources.value, new Set(groups.value.map((g) => g.id)));
    musicianRun.ran = false;
    musicianRun.error = null;
    musicianRun.log = [];
    if (personsAllowed.value) {
        musicianRun.log = await updateMusicianSources(groupId, next, musicianApi());
    }
    await persistSettings({ musicianSourceGroupIds: next.length ? next : undefined });
    musicianSourceGroupIds.value = next;
    draftMusicianSources.value = [...next];
    musicianRun.ran = true;
    await loadMusicianMembers();
}

/**
 * „Einrichtung abschließen": a retrofit that stopped after the group and its rights were made (the settings could not be
 * saved) left a group the page takes for a foreign one. Asks, then adopts it and adds what is missing.
 */
async function finishPeopleSetup(): Promise<void> {
    const groupId = orphanPeopleId.value;
    const deviceId = selected.device;
    if (!repository || !catalog || groupId === null || deviceId === null) return;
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
            calendarIds: calendars.map((c) => c.id),
            roomIds: rooms.map((r) => r.id),
            serviceGroupIds: serviceGroupList.flatMap((g) => (typeof g.id === 'number' ? [g.id] : [])),
        };
        const names = {
            calendars: new Map(calendars.map((c) => [c.id, c.name] as const)),
            rooms: new Map(rooms.map((r) => [r.id, r.name] as const)),
            groups: new Map(groups.value.map((g) => [g.id, g.name] as const)),
            serviceGroups: new Map(serviceGroupList.flatMap((g) => (typeof g.id === 'number' ? [[g.id, (g.name ?? '').trim()] as const] : []))),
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
    if (!repository) return;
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
    if (!repository) return;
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
            draftMusicianSources.value = [];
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

/** A failed save of the settings: 401 and 403 name the missing module right instead of the bare status. */
function explainSave(e: unknown): string {
    const status = httpStatus(e);
    return status === 401 || status === 403 ? t.setup.settingsNotSaved401 : explain(e);
}

/** The api of the assistant, with a refusal of a locked right named by the right (Plan.md 110). */
function lockAwareApi(): ProvisionApi {
    return withLockNames(churchToolsProvisionApi, (id) => catalog?.name(id));
}

function explain(e: unknown): string {
    if (e instanceof LockedPermissionError) return e.message;
    if (httpStatus(e) === 403) {
        return t.setup.rightsOfOthers;
    }
    return serverMessage(e) ?? (e instanceof Error ? e.message : String(e));
}

/** The name of the data a right is for, to name what a device holds beyond its plan (Plan.md 94 B). */
function dataName(authId: number, dataId: number): string | undefined {
    if (authId === AUTH.wikiCategoryView || authId === AUTH.wikiCategoryEdit) {
        return wikiNames.get(dataId);
    }
    if (dataId === categories.status) return STATUS_CATEGORY.name;
    if (dataId === categories.drafts) return DRAFTS_CATEGORY.name;
    if (dataId === categories.changelog) return CHANGELOG_CATEGORY.name;
    if (dataId === controlCategoryId) return CONTROL_CATEGORY.name;
    const key = (Object.keys(CATEGORIES) as CategoryKey[]).find((k) => categories[k] === dataId);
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
                wikiCategoryId,
                wikiCategoryName: wikiCategory.value?.name,
                moduleRights: moduleRights('designer'),
                forbidden: forbiddenRights('designer'),
                roomIds: rooms.map((r) => r.id),
                controlRights: controlCategoryId === null || !rehearsalScreenIds.value.length ? undefined : (plan.value?.find((spec) => spec.key === 'designer')?.grants.filter((g) => g.dataId?.length === 1 && g.dataId[0] === controlCategoryId) ?? []),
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
                calendars,
                usedCalendarIds,
                publicCalendarIds,
                rooms,
                roomTypeMissing: roomTypeMissing.value,
                usedRoomIds,
                appointmentRooms,
                serviceCalendarIds,
                agendaCalendarIds,
                agendaServiceGroupIds: grantableServiceGroups(agendaServiceGroupIds, serviceGroupList),
                songsheetInUse,
                rehearsalScreens: rehearsalScreenIds.value.length > 0,
                clickScreens: clickScreenIds.value.length > 0,
                controlRights: controlCategoryId === null ? undefined : (plan.value?.find((spec) => spec.key === 'device')?.grants.filter((g) => g.dataId?.length === 1 && g.dataId[0] === controlCategoryId) ?? []),
                screenCalendarIds: releasedCalendars.value,
                videoInUse,
                peopleGroup: peopleGroupId.value === null ? undefined : { id: peopleGroupId.value, name: groups.value.find((g) => g.id === peopleGroupId.value)?.name ?? GROUP_NAMES.people },
                peopleInUse,
                releasedPeopleGroups: releasedPeopleGroups.value.map((id) => ({ id, name: groupNameById(id) })),
                releasedPersonFields: releasedPersonFields.value.map((key) => ({ key, name: personFieldName(key), level: personFieldInfo.value?.find((f) => f.key === key)?.secLevel ?? null })),
                securityLevels: securityLevels.value,
                devicePostsDisabled: postsDisabledIn(groupId),
                wikiCategoryId,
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
                authName: (authId) => catalog?.name(authId),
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

/** „keine" stays a choice of its own: a group can be let go again. */
const groupOptions = computed(() => [{ value: '', label: t.setup.groups.noneChosen }, ...groups.value.map((g) => ({ value: g.id, label: g.name }))]);

function choose(side: Side, value: string): void {
    selected[side] = value ? Number(value) : null;
    void check(side);
}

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

onMounted(async () => {
    try {
        admin.value = await isAdministrator();
        if (!admin.value) return;
        const handle = await getRepository();
        repository = handle.repository;
        demo.value = handle.demo;
        if (page.value === 'services') void loadServices();
        if (page.value === 'people') void loadPersonFields();
        // The device check names a missing room type: it waits for this read below.
        const roomTypesRead = loadRoomTypes();
        const [list, settings, wikiCategories, calendarList, publicCalendars, used, screenList, resources, usedRooms, roomsAtAppointments, serviceCalendars, agendaCalendars, agendaGroups, serviceGroupRead, videos, people, songsheets, permissions, types] = await Promise.all([
            loadGroups(),
            repository.loadSettings(),
            churchtoolsClient.get<WikiCategory[]>('/wiki/categories'),
            fetchCalendars(),
            fetchPublicCalendars(instanceBaseUrl()),
            repository.calendarIdsInUse(),
            repository.listScreens(),
            fetchResourceMasterdata().catch(() => null),
            repository.roomIdsInUse(),
            repository.appointmentRoomsInUse(),
            repository.serviceCalendarIdsInUse(),
            repository.agendaCalendarIdsInUse(),
            repository.agendaServiceGroupIdsInUse(),
            fetchServiceGroups().catch((): ServiceGroupResponse[] => []),
            repository.videoInUse(),
            repository.peopleInUse(),
            repository.songsheetInUse(),
            loadGroupPermissions(),
            loadGroupTypes().catch(() => null),
        ]);
        groupPermissions.value = permissions;
        groupTypes.value = types;
        screens.value = screenList;
        device.slug = screenList[0]?.slug ?? '';
        groups.value = list;
        wikiNames = new Map(wikiCategories.map((c) => [c.id, c.name]));
        wikiCategory.value = pickCategory(wikiCategories, settings);
        wikiCategoryId = wikiCategory.value?.id ?? null;
        // Kept by id from now on, so renaming the area in the wiki loses nothing (Plan.md 84, G58).
        if (admin.value && !demo.value && settings && wikiCategoryId !== null && settings.wikiCategoryId !== wikiCategoryId) {
            await persistSettings({ wikiCategoryId }).catch((e: unknown) => console.warn('Wiki-Bereich nicht vermerkt:', e));
        }
        wikiCategoryIdKnown.value = wikiCategoryId !== null;
        settingsLoaded.value = true;
        void loadRehearsalPlaylists();
        calendars = calendarList;
        publicCalendarIds = publicCalendars.map((c) => c.id);
        const publicIds = new Set(publicCalendarIds);
        internalCalendars.value = calendarList.filter((c) => !publicIds.has(c.id));
        releasedCalendars.value = sortedIds(settings?.screenCalendarIds ?? [], new Set(internalCalendars.value.map((c) => c.id)));
        draftCalendars.value = [...releasedCalendars.value];
        releasedPeopleGroups.value = sortedIds(settings?.peopleGroupIds ?? [], new Set(list.map((g) => g.id)));
        draftPeopleGroups.value = [...releasedPeopleGroups.value];
        releasedPersonFields.value = [...(settings?.personFields ?? settings?.personFieldKeys ?? [])];
        draftPersonFields.value = [...releasedPersonFields.value];
        usedCalendarIds = used;
        rooms = resources ? roomsOf(resources, settings?.roomTypeIds) : [];
        usedRoomIds = usedRooms;
        appointmentRooms = roomsAtAppointments;
        serviceCalendarIds = serviceCalendars;
        agendaCalendarIds = agendaCalendars;
        agendaServiceGroupIds = agendaGroups;
        serviceGroupList = serviceGroupRead;
        videoInUse = videos;
        peopleInUse = people;
        songsheetInUse = songsheets;
        selected.designer = settings?.designerGroupId ?? null;
        selected.device = settings?.deviceGroupId ?? null;
        peopleGroupId.value = settings?.peopleGroupId ?? null;
        musicianGroupId.value = settings?.musicianGroupId ?? null;
        musicianSourceGroupIds.value = sortedIds(settings?.musicianSourceGroupIds ?? [], new Set(list.map((g) => g.id)));
        draftMusicianSources.value = [...musicianSourceGroupIds.value];
        rehearsalScreenIds.value = releasedRehearsalScreens(settings, screenList);
        draftRehearsalScreens.value = [...rehearsalScreenIds.value];
        rehearsalPlaylistIds.value = [...(settings?.rehearsalPlaylistIds ?? [])];
        draftRehearsalPlaylists.value = [...rehearsalPlaylistIds.value];
        clickScreenIds.value = releasedClickScreens(settings, screenList);
        draftClickScreens.value = [...clickScreenIds.value];
        peopleDeviceIds.value = settings?.peopleDeviceIds ?? [];
        Object.assign(savedGroups, selected);
        createdGroupIds.value = settings?.createdGroupIds ?? [];
        // Known from the settings read above; `loadServices` reads them again before the list can change anything.
        allowedServices.value = settings?.allowedServiceIds ?? [];
        const merkmal = types ? defaultGroupTypeId(types) : null;
        createdTypeId.value = settings?.createdGroupTypeId ?? merkmal;
        chosenTypeId.value = merkmal;
        createdWikiCategoryId.value = settings?.createdWikiCategoryId ?? null;
        knownFields = assistantFields();
        if (!demo.value) {
            // Without these the assistant only explains; the page itself still works.
            // An administrator's visit creates the category of the signs of life, if it is missing (Plan.md 59).
            const statusId = (admin.value ? repository.ensureStatusCategory() : repository.statusCategoryId()).catch(() => null);
            const controlId = (admin.value ? repository.ensureControlCategory() : repository.controlCategoryId()).catch(() => null);
            const draftsId = (admin.value ? repository.drafts.ensureCategory() : repository.drafts.categoryId()).catch(() => null);
            const changelogId = (admin.value ? repository.changelog.ensureCategory() : repository.changelog.categoryId()).catch(() => null);
            let visible: Partial<Record<CategoryKey, number>>;
            [visible, catalog] = await Promise.all([repository.visibleCategories(), loadAuthCatalog().catch(() => null)]);
            const status = await statusId;
            const drafts = await draftsId;
            const changelog = await changelogId;
            controlCategoryId = await controlId;
            hasControlCategory.value = controlCategoryId !== null;
            categories = {
                ...visible,
                ...(status === null ? {} : { status }),
                ...(drafts === null ? {} : { drafts }),
                ...(changelog === null ? {} : { changelog }),
            };
            assistant.allowed = true;
        }
        computePlan();
        await roomTypesRead;
        await Promise.all([check('designer'), check('device')]);
        if (!demo.value) {
            personsAllowed.value = await canManagePermissions().catch(() => undefined);
            await findOrphanPeople();
            await churchtoolsClient
                .get<Record<string, unknown>>('/permissions/global')
                .then((global) => {
                    settingsWritable.value = maySaveSettings(global[EXTENSION_KEY] as Partial<ModulePermissions> | undefined, categories.settings);
                })
                .catch(() => undefined);
            await keepRehearsalCatalog();
        }
    } catch (e) {
        error.value = explain(e);
    }
});

type CardStatus = { tone: 'ok' | 'warn' | 'neutral'; text: string };

/**
 * The mark on the card "Gruppen und Rechte", from the checks the page runs on arrival anyway – no request of
 * its own. Nothing while they run (a mark that changes would jump), and nothing in the demo, which has no groups.
 */
const groupsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value || demo.value) return null;
    if (selected.designer === null && selected.device === null) return { tone: 'neutral', text: word.notSet };
    if (busy.designer || busy.device) return null;
    if ((selected.designer !== null && !checks.designer) || (selected.device !== null && !checks.device)) return null;
    const problems = [...(checks.designer ?? []), ...(checks.device ?? [])].filter((c) => c.level === 'fail' || c.level === 'warn').length;
    if (problems) return { tone: 'warn', text: word.toCheck(problems) };
    if (selected.designer === null || selected.device === null) return { tone: 'warn', text: word.groupMissing };
    return { tone: 'ok', text: word.allWell };
});

/** The services released so far, from the settings read on arrival. */
const servicesStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value) return null;
    const n = allowedServices.value.length;
    return n ? { tone: 'warn', text: word.released(n) } : { tone: 'neutral', text: word.noneReleased };
});

/** Which resource types count as rooms; a warning where none does. */
const roomsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!roomTypesKnown.value || !resourceTypes.value) return null;
    if (roomTypeMissing.value) return { tone: 'warn', text: word.noRoomType };
    const names = resourceTypes.value.filter((type) => roomTypeIds.value.includes(type.id)).map((type) => type.name);
    if (!names.length) return { tone: 'neutral', text: word.noResources };
    return { tone: 'ok', text: names.length === 1 ? names[0]! : word.roomTypes(names.length) };
});

/** How many internal calendars are released; nothing to decide where all are public. */
const calendarsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value || !internalCalendars.value) return null;
    if (!internalCalendars.value.length) return { tone: 'neutral', text: word.allPublic };
    const n = releasedCalendars.value.length;
    return n ? { tone: 'warn', text: word.released(n) } : { tone: 'neutral', text: word.noneReleased };
});

/** How many existing groups are released for the block "Personen"; "Infoscreen-People" needs no release. */
const peopleGroupsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value) return null;
    const n = releasedPeopleGroups.value.length;
    return n ? { tone: 'warn', text: word.released(n) } : { tone: 'neutral', text: word.noneReleased };
});

/** How many band groups feed the musicians' group; "Nicht eingerichtet" without the group. */
const musiciansStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value) return null;
    if (musicianGroupId.value === null) return { tone: 'neutral', text: word.notSet };
    return { tone: 'ok', text: word.bands(musicianSourceGroupIds.value.length) };
});

/** The cards of the overview, each to a page of its own; the wiki card only where there is an area (as before). */
const overviewCards = computed(() => {
    const wiki = settingsLoaded.value && wikiCategory.value && !demo.value;
    const cards: { key: string; route: string; icon: IconName; title: string; intro: string; status: CardStatus | null; dim?: boolean }[] = [
        { key: 'groups', route: 'setup-groups', icon: 'lock', title: t.setup.groups.title, intro: t.setup.groups.intro, status: groupsStatus.value },
        { key: 'tv', route: 'setup-tv', icon: 'link', title: t.setup.tv.title, intro: t.setup.tv.intro, status: null },
    ];
    if (wiki) {
        cards.push({ key: 'wiki', route: 'setup-wiki', icon: 'image', title: t.setup.wiki.title, intro: t.setup.wiki.intro, status: { tone: 'ok', text: t.setup.overview.status.done } });
    }
    cards.push({ key: 'services', route: 'setup-services', icon: 'person', title: t.setup.services.title, intro: t.setup.services.intro, status: servicesStatus.value });
    cards.push({ key: 'rooms', route: 'setup-rooms', icon: 'door', title: t.setup.rooms.title, intro: t.setup.rooms.intro, status: roomsStatus.value });
    cards.push({ key: 'calendars', route: 'setup-calendars', icon: 'calendar', title: t.setup.calendars.title, intro: t.setup.calendars.intro, status: calendarsStatus.value });
    cards.push({ key: 'people', route: 'setup-people', icon: 'people', title: t.setup.peopleGroups.title, intro: t.setup.peopleGroups.intro, status: peopleGroupsStatus.value });
    // The musicians steer the song sheet: the card opens where a sheet is shown or the group exists already (Plan.md 121 E3);
    // before that it stands dimmed with its reason, so the function is not mistaken for missing.
    if (settingsLoaded.value && !demo.value) {
        const open = songsheetInUse || musicianGroupId.value !== null;
        cards.push({
            key: 'musicians',
            route: 'setup-musicians',
            icon: 'music',
            title: t.setup.musicians.title,
            intro: open ? t.setup.musicians.intro : t.setup.musicians.waiting,
            status: open ? musiciansStatus.value : null,
            dim: !open,
        });
    }
    return cards;
});

/** The cards under three headings: set up once, needed per screen, released for the screens. */
const overviewSections = computed(() => {
    const words = t.setup.overview.sections;
    return [
        { key: 'setup', title: words.setup, keys: ['groups', 'wiki'] },
        { key: 'screens', title: words.screens, keys: ['tv', 'musicians'] },
        { key: 'shown', title: words.shown, keys: ['services', 'rooms', 'calendars', 'people'] },
    ].map(({ key, title, keys }) => ({ key, title, cards: overviewCards.value.filter((card) => keys.includes(card.key)) }));
});

// RouterView keeps this instance: arriving on the page later loads the services then.
watch(page, (now) => {
    if (now === 'services' && admin.value) void loadServices();
    if (now === 'people' && admin.value) void loadPersonFields();
});

/**
 * Addresses for the TVs, way B (Plan.md, D; G9, G32): the device account's
 * token goes into the address, so the TV signs itself in on every load.
 * Password and token are kept nowhere – not in the settings, which designers
 * can read; the address exists only on this page and in the kiosk browser.
 */
const screens = ref<ScreenDoc[]>([]);

/**
 * The settings of a screen from here too (Plan.md 132 C, #407): the screen chosen for the address opens the dialog of its card on
 * the start page. Both ways are the administrators' alone; the name of the one saving comes with the first opening.
 */
const configuringScreen = ref<ScreenDoc | null>(null);
const settingsAuthor = ref<string | null>(null);
async function openScreenSettings(): Promise<void> {
    const screen = screens.value.find((sc) => sc.slug === device.slug);
    if (!screen) return;
    if (settingsAuthor.value === null) settingsAuthor.value = await currentPerson().then(displayName, () => '');
    configuringScreen.value = screen;
}
async function screenSettingsSaved(): Promise<void> {
    configuringScreen.value = null;
    if (repository) screens.value = await repository.listScreens();
}
const device = reactive({
    slug: '',
    username: '',
    password: '',
    busy: false,
    error: null as string | null,
    url: null as string | null,
    personId: null as number | null,
    copied: false,
});

async function createTvAddress(): Promise<void> {
    if (!device.slug || !device.username.trim() || !device.password) return;
    Object.assign(device, { busy: true, error: null, url: null, personId: null, copied: false });
    try {
        const login = await createDeviceLogin(instanceBaseUrl(), device.username, device.password);
        device.url = withDeviceLogin(playerUrl(device.slug), login);
        device.personId = login.personId;
    } catch (e) {
        device.error = e instanceof Error ? e.message : String(e);
    } finally {
        device.password = '';
        device.busy = false;
    }
}

const musicianCopied = ref(false);
async function copyControlAddress(): Promise<void> {
    try {
        await navigator.clipboard.writeText(controlUrl());
        musicianCopied.value = true;
    } catch {
        // Without clipboard access the address stays visible for copying by hand.
    }
}

async function copyTvAddress(): Promise<void> {
    if (!device.url) return;
    try {
        await navigator.clipboard.writeText(device.url);
        device.copied = true;
    } catch {
        // Without clipboard access the address stays visible for copying by hand.
    }
}

/** Which build is installed (Plan.md, 12). */
const APP_VERSION = __APP_VERSION__;

const SYMBOL = { ok: '✓', warn: '!', fail: '✗', info: 'i' } as const;
const SIDES: { side: Side; title: string; purpose: string }[] = [
    {
        side: 'designer',
        title: t.setup.groups.designer.title,
        purpose: t.setup.groups.designer.purpose,
    },
    {
        side: 'device',
        title: t.setup.groups.device.title,
        purpose: t.setup.groups.device.purpose,
    },
];
</script>

<template>
    <ModulePage>
        <div class="setup">
            <RouterLink v-if="page !== 'overview'" class="d-btn back" :to="{ name: 'setup' }" data-testid="settings-back">
                <Icon name="back" :size="16" /> {{ t.common.settings }}
            </RouterLink>
            <PageHeader :icon="header.icon" :title="header.title" testid="setup-heading">
                {{ header.intro }}
                <template v-if="admin && formPage" #actions>
                    <span v-if="formState === 'saved' && !formDirty" class="ok" role="status" data-testid="settings-saved">{{ t.setup.saved }}</span>
                    <button class="d-btn" type="button" :disabled="!formDirty || formState === 'saving'" data-testid="settings-discard" @click="discardForm(formPage)">
                        {{ t.common.discard }}
                    </button>
                    <button class="d-btn d-btn--primary" type="button" :disabled="!formDirty || formState === 'saving'" data-testid="settings-save" @click="saveForm">
                        {{ formState === 'saving' ? t.setup.saving : t.common.save }}
                    </button>
                </template>
            </PageHeader>
            <p v-if="admin === null" class="empty">{{ t.common.loading }}</p>
            <section v-else-if="!admin" class="d-banner d-banner--warning" data-testid="setup-admins-only">
                <strong>{{ t.setup.adminsOnly.title }}</strong>
                <p>{{ t.setup.adminsOnly.text }}</p>
            </section>
            <template v-else>
                <p v-if="error" class="error" role="alert">{{ error }}</p>

                <template v-if="page === 'overview'">
                    <section v-for="section in overviewSections" :key="section.key" class="cards" :aria-labelledby="`cards-${section.key}`" :data-testid="`settings-section-${section.key}`">
                        <h2 :id="`cards-${section.key}`" class="cards-title">{{ section.title }}</h2>
                        <component
                            :is="card.dim ? 'div' : RouterLink"
                            v-for="card in section.cards"
                            :key="card.key"
                            class="d-card settings-card"
                            :class="{ 'settings-card--dim': card.dim }"
                            :to="card.dim ? undefined : { name: card.route }"
                            :aria-disabled="card.dim || undefined"
                            :data-testid="`settings-card-${card.key}`"
                        >
                            <span class="settings-card-icon"><Icon :name="card.icon" :size="20" /></span>
                            <span class="settings-card-body">
                                <h3>{{ card.title }}</h3>
                                <p class="muted">{{ card.intro }}</p>
                            </span>
                            <span
                                v-if="card.status"
                                class="status"
                                :class="`status--${card.status.tone}`"
                                :data-testid="`settings-status-${card.key}`"
                            >
                                <Icon v-if="card.status.tone === 'ok'" name="check" :size="12" />
                                {{ card.status.text }}
                            </span>
                            <Icon v-if="!card.dim" name="forward" class="settings-card-forward" />
                        </component>
                    </section>
                </template>

                <template v-if="page === 'groups'">
                    <p class="lead">{{ t.setup.groups.lead }}</p>

                    <section class="d-card card assistant" data-testid="assistant">
                        <h2>{{ t.setup.groups.assistant }}</h2>
                        <template v-if="createdGroupIds.length">
                            <p>{{ t.setup.groups.done(groupName('designer'), groupName('device')) }}</p>
                            <p v-if="peopleGroupId !== null" data-testid="people-group-hint">{{ t.setup.groups.donePeople(groups.find((g) => g.id === peopleGroupId)?.name ?? GROUP_NAMES.people) }}</p>
                            <p>{{ t.setup.groups.doneHint }}</p>
                            <details class="more-info">
                                <summary>{{ t.setup.more }}</summary>
                                <p>{{ t.setup.groups.doneDetail }}</p>
                            </details>
                            <div class="actions">
                                <button
                                    class="d-btn d-btn--primary"
                                    type="button"
                                    :disabled="!assistant.allowed || !plan || assistant.running || !abilities.refresh.allowed || settingsWritable === false"
                                    data-testid="update-rights"
                                    @click="updateRights"
                                >
                                    {{ t.setup.groups.updateRights }}
                                </button>
                                <button class="d-btn d-btn--danger" type="button" :disabled="assistant.running || !abilities.remove.allowed || settingsWritable === false" data-testid="remove-setup" @click="openRemoveSetup">
                                    {{ t.setup.groups.removeSetup }}
                                </button>
                            </div>
                            <BusyNote v-if="assistant.running" :text="t.setup.groups.working" data-testid="assistant-busy" />
                            <p v-for="button in (['refresh', 'remove'] as const).filter((b) => abilityHint(b))" :key="button" class="muted small" :data-testid="`ability-hint-${button}`">
                                {{ abilityHint(button) }}
                            </p>
                            <p v-if="settingsWritable === false" class="muted small" data-testid="no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                        </template>
                        <template v-else>
                            <p>{{ t.setup.groups.fresh }}</p>
                            <p v-if="planProblem" class="muted">{{ planProblem }}</p>
                            <p v-else-if="foreignGroups.length" class="warn">
                                {{ t.setup.groups.foreign(foreignGroups.map((g) => `„${g.name}"`).join(' und ')) }}
                            </p>
                            <details v-if="plan" class="plan">
                                <summary>{{ t.setup.groups.whatHappens }}</summary>
                                <div v-for="group in plan" :key="group.key">
                                    <strong>{{ group.name }}</strong> – {{ t.setup.groups.allRoles }}
                                    <ul>
                                        <li v-for="grant in group.grants" :key="`${grant.authId}`">{{ grant.label }}</li>
                                    </ul>
                                </div>
                                <p v-if="wikiMissing" class="muted small">{{ t.setup.groups.wikiWillBeCreated }}</p>
                            </details>
                            <label class="d-field">
                                {{ t.setup.groups.type }}
                                <SelectMenu
                                    :model-value="chosenTypeId ?? undefined"
                                    :options="(groupTypes ?? []).map((type) => ({ value: type.id, label: type.name }))"
                                    :placeholder="t.setup.groups.pleaseChoose"
                                    testid="group-type"
                                    @update:model-value="chosenTypeId = Number($event) || null"
                                />
                            </label>
                            <p v-if="groupTypes === null" class="muted small">{{ t.setup.groups.typesFailed }}</p>
                            <p v-else class="muted small">{{ t.setup.groups.typeRecommended }}</p>
                            <div class="actions">
                                <button
                                    class="d-btn d-btn--primary"
                                    type="button"
                                    data-testid="run-assistant"
                                    :disabled="!assistant.allowed || !plan || foreignGroups.length > 0 || assistant.running || chosenTypeId === null || !abilities.create.allowed || settingsWritable === false"
                                    @click="runAssistant"
                                >
                                    {{ t.setup.groups.create }}
                                </button>
                            </div>
                            <BusyNote v-if="assistant.running" :text="t.setup.groups.working" data-testid="assistant-busy" />
                            <p v-if="abilityHint('create')" class="muted small" data-testid="ability-hint-create">{{ abilityHint('create') }}</p>
                            <p v-if="settingsWritable === false" class="muted small" data-testid="no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                        </template>
                        <ul v-if="assistant.log.length" class="log" data-testid="assistant-log">
                            <li v-for="(line, i) in assistant.log" :key="i">{{ line }}</li>
                        </ul>
                        <p v-if="assistant.error" class="error" role="alert">{{ assistant.error }}</p>
                    </section>

                    <div class="sides">
                        <section v-for="{ side, title, purpose } in SIDES" :key="side" class="d-card card" :data-testid="`setup-${side}`">
                            <h2>{{ title }}</h2>
                            <p class="muted">{{ purpose }}</p>
                            <label class="d-field">
                                {{ t.setup.groups.group }}
                                <SelectMenu
                                    :model-value="selected[side] ?? ''"
                                    :options="groupOptions"
                                    :testid="`group-${side}`"
                                    @update:model-value="choose(side, String($event))"
                                />
                            </label>
                            <p v-if="!groups.length && !error" class="muted">{{ t.setup.groups.loadingGroups }}</p>
                            <p class="muted small">{{ t.setup.groups.noSuitable }}</p>

                            <p v-if="busy[side]" class="muted">{{ t.setup.groups.checking }}</p>
                            <div v-else-if="checks[side]" class="checks" :data-testid="`checks-${side}`">
                                <details
                                    v-for="group in groupChecks(checks[side]!)"
                                    :key="group.category"
                                    :class="`check-group check-group--${group.level}`"
                                    data-testid="check-group"
                                    :data-category="group.category"
                                >
                                    <summary>
                                        <span class="check-group-head">
                                            <span :class="`check--${group.level}`">
                                                <span class="symbol" aria-hidden="true">{{ SYMBOL[group.level] }}</span>
                                            </span>
                                            <strong>{{ group.title }}</strong>
                                            <span class="check-group-summary muted">{{ group.summary }}</span>
                                            <Icon name="chevron-down" :size="14" class="chevron" />
                                        </span>
                                    </summary>
                                    <ul class="check-list">
                                        <li v-for="(c, i) in group.checks" :key="i" :class="`check--${c.level}`">
                                            <span class="symbol" aria-hidden="true">{{ SYMBOL[c.level] }}</span>
                                            <span>
                                                {{ c.text }}
                                                <small v-if="c.detail" class="muted">{{ c.detail }}</small>
                                            </span>
                                        </li>
                                    </ul>
                                </details>
                            </div>
                        </section>
                    </div>

                    <p class="muted small">{{ t.setup.groups.checkNote }}</p>
                </template>

                <template v-if="page === 'services'">
                    <section class="d-card card" data-testid="allowed-services">
                        <!-- Before the list, not beside it: releasing a service publishes names (Plan.md 58). -->
                        <div class="privacy-alert" role="note" data-testid="allowed-services-warning">
                            <h2>{{ t.setup.services.privacyTitle }}</h2>
                            <p>{{ t.setup.services.privacy }}</p>
                            <p><strong>{{ t.setup.services.privacyAsk }}</strong></p>
                        </div>
                        <p class="lead">{{ t.setup.services.lead }}</p>
                        <p v-if="servicesFailed" class="error" role="alert" data-testid="allowed-services-failed">
                            {{ t.setup.services.failed }}
                        </p>
                        <p v-else-if="!serviceList" class="empty">{{ t.common.loading }}</p>
                        <p v-else-if="!serviceList.length" class="muted" data-testid="allowed-services-none">
                            {{ t.setup.services.none }}
                        </p>
                        <div v-else class="d-choices">
                            <label v-for="s in serviceList" :key="s.id" class="d-choice">
                                <input
                                    type="checkbox"
                                    :checked="draftServices.includes(s.id)"
                                    :disabled="!draftServices.includes(s.id) && draftServices.length >= ALLOWED_SERVICES_MAX"
                                    data-testid="allowed-service"
                                    @change="toggleAllowedService(s.id, ($event.target as HTMLInputElement).checked, $event.target as HTMLInputElement)"
                                >
                                {{ s.name }}
                            </label>
                        </div>
                    </section>
                </template>

                <template v-if="page === 'rooms'">
                    <!-- Plan.md 86: not every church has the resource type "Raum"; an administrator chooses which types are rooms. -->
                    <section class="d-card card" data-testid="room-types">
                        <p class="lead">{{ t.setup.rooms.lead }}</p>
                        <p v-if="roomTypesFailed && !resourceTypes" class="error" role="alert" data-testid="room-types-failed">{{ t.setup.rooms.failed }}</p>
                        <p v-else-if="!resourceTypes" class="empty">{{ t.common.loading }}</p>
                        <p v-else-if="!resourceTypes.length" class="muted" data-testid="room-types-none">{{ t.setup.rooms.none }}</p>
                        <template v-else>
                            <p v-if="roomTypeMissing" class="d-banner d-banner--warning" role="note" data-testid="room-types-missing">{{ t.setup.rooms.missing }}</p>
                            <div class="d-choices">
                                <label v-for="type in resourceTypes" :key="type.id" class="d-choice">
                                    <input
                                        type="checkbox"
                                        :checked="draftRoomTypes.includes(type.id)"
                                        data-testid="room-type"
                                        @change="toggleRoomType(type.id, ($event.target as HTMLInputElement).checked)"
                                    >
                                    <span class="d-choice-text">
                                        <span>{{ type.name }}</span>
                                        <small>{{ type.resources.length ? type.resources.join(', ') : t.setup.rooms.empty }}</small>
                                    </span>
                                </label>
                            </div>
                        </template>
                    </section>
                </template>

                <template v-if="page === 'calendars'">
                    <!-- Plan.md 85 b: an administrator releases single non-public calendars for screens. -->
                    <section class="d-card card" data-testid="screen-calendars">
                        <p class="lead">{{ t.setup.calendars.lead }}</p>
                        <p class="muted">{{ t.setup.calendars.detail }}</p>
                        <p v-if="!internalCalendars" class="empty">{{ t.common.loading }}</p>
                        <p v-else-if="!internalCalendars.length" class="muted" data-testid="screen-calendars-none">{{ t.setup.calendars.none }}</p>
                        <div v-else class="d-choices">
                            <label v-for="c in internalCalendars" :key="c.id" class="d-choice">
                                <input
                                    type="checkbox"
                                    :checked="draftCalendars.includes(c.id)"
                                    :disabled="!draftCalendars.includes(c.id) && draftCalendars.length >= RELEASED_CALENDARS_MAX"
                                    data-testid="screen-calendar"
                                    @change="toggleReleasedCalendar(c.id, ($event.target as HTMLInputElement).checked)"
                                >
                                <span class="d-choice-text">
                                    <span>{{ c.name }}</span>
                                    <small>{{ t.setup.calendars.notPublic }}</small>
                                </span>
                            </label>
                        </div>
                    </section>
                </template>

                <template v-if="page === 'people'">
                    <!-- Plan.md 112, Stück 2a: an administrator releases existing groups for the block "Personen". -->
                    <section class="d-card card" data-testid="people-groups">
                        <h2>{{ t.setup.peopleGroups.heading }}</h2>
                        <p class="lead">{{ t.setup.peopleGroups.lead }}</p>
                        <details class="more-info">
                            <summary>{{ t.setup.more }}</summary>
                            <p v-for="text in t.setup.peopleGroups.detail" :key="text">{{ text }}</p>
                        </details>
                        <p v-if="!settingsLoaded" class="empty">{{ t.common.loading }}</p>
                        <template v-else>
                            <label class="d-field">
                                {{ t.setup.peopleGroups.add }}
                                <SelectMenu
                                    :model-value="undefined"
                                    :options="releasableGroups.map((g) => ({ value: g.id, label: g.name }))"
                                    :placeholder="t.setup.peopleGroups.choose"
                                    :disabled="!releasableGroups.length || draftPeopleGroups.length >= RELEASED_GROUPS_MAX"
                                    testid="people-group-add"
                                    @update:model-value="releasePeopleGroup"
                                />
                            </label>
                            <p v-if="!draftPeopleGroups.length" class="muted" data-testid="people-groups-none">{{ t.setup.peopleGroups.none }}</p>
                            <ul v-else class="released-groups">
                                <li v-for="id in draftPeopleGroups" :key="id" data-testid="people-group-released">
                                    <span>{{ groupNameById(id) }}</span>
                                    <button class="d-btn" type="button" :aria-label="t.setup.peopleGroups.withdraw(groupNameById(id))" data-testid="people-group-withdraw" @click="withdrawPeopleGroup(id)">
                                        {{ t.common.remove }}
                                    </button>
                                </li>
                            </ul>
                            <template v-if="peopleGroupId === null && !demo">
                                <h3>{{ t.setup.addPeople.heading }}</h3>
                                <p v-if="!createdGroupIds.length" class="muted" data-testid="people-own-needs-assistant">{{ t.setup.addPeople.needsAssistant }}</p>
                                <template v-else-if="orphanPeopleId !== null">
                                    <p class="muted" data-testid="people-orphan">{{ t.setup.addPeople.finishHint }}</p>
                                    <div class="actions">
                                        <button class="d-btn" type="button" :disabled="assistant.running || settingsWritable === false" data-testid="finish-people-group" @click="finishPeopleSetup">
                                            {{ t.setup.addPeople.finishButton }}
                                        </button>
                                    </div>
                                    <BusyNote v-if="assistant.running" :text="t.setup.groups.working" />
                                    <p v-if="settingsWritable === false" class="muted small" data-testid="people-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                                </template>
                                <template v-else>
                                    <p class="muted" data-testid="people-missing">{{ t.setup.addPeople.optional }}</p>
                                    <div class="actions">
                                        <button
                                            class="d-btn"
                                            type="button"
                                            :disabled="!assistant.allowed || settingsWritable === false || !catalog || assistant.running || selected.device === null || !createdGroupIds.includes(selected.device) || foreignGroups.length > 0 || (createdTypeId ?? chosenTypeId) === null || !abilities.create.allowed"
                                            data-testid="add-people-group"
                                            @click="addPeopleGroup"
                                        >
                                            {{ t.setup.addPeople.button }}
                                        </button>
                                    </div>
                                    <BusyNote v-if="assistant.running" :text="t.setup.groups.working" />
                                    <p v-if="settingsWritable === false" class="muted small" data-testid="people-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                                </template>
                            </template>
                            <ul v-if="peopleOwn.log.length" class="log" data-testid="people-own-log">
                                <li v-for="(line, i) in peopleOwn.log" :key="i">{{ line }}</li>
                            </ul>
                            <p v-if="peopleOwn.error" class="error" role="alert" data-testid="people-own-error">{{ peopleOwn.error }}</p>
                            <p v-if="peopleOwn.ran && !peopleOwn.error && peopleGroupId !== null" data-testid="people-own-done">{{ t.setup.groups.donePeople(groups.find((g) => g.id === peopleGroupId)?.name ?? GROUP_NAMES.people) }}</p>
                        </template>
                    </section>

                    <!-- Plan.md 112, Stück 3: person fields – the device reads up to its security level as a whole, the block shows only the ticked ones. -->
                    <section class="d-card card" data-testid="person-fields">
                        <div class="privacy-alert" role="note" data-testid="person-fields-warning">
                            <h2>{{ t.setup.personFields.privacyTitle }}</h2>
                            <p>{{ t.setup.personFields.privacy }}</p>
                            <p><strong>{{ t.setup.personFields.privacyAsk }}</strong></p>
                        </div>
                        <h2>{{ t.setup.personFields.title }}</h2>
                        <p class="lead">{{ t.setup.personFields.lead }}</p>
                        <details class="more-info">
                            <summary>{{ t.setup.more }}</summary>
                            <p v-for="text in t.setup.personFields.detail" :key="text">{{ text }}</p>
                        </details>
                        <p v-if="!settingsLoaded" class="empty">{{ t.common.loading }}</p>
                        <template v-else>
                            <p v-if="!personFieldsFailed && personFieldInfo" class="muted" data-testid="person-fields-reach">
                                {{ deviceReach === undefined ? t.setup.personFields.reachUnknown : deviceReach === null ? t.setup.personFields.reachNone : t.setup.personFields.reach(levelName(deviceReach)) }}
                            </p>
                            <p v-if="personFieldsFailed" class="error" role="alert" data-testid="person-fields-failed">{{ t.setup.personFields.failed }}</p>
                            <p v-else-if="!personFieldInfo" class="empty">{{ t.common.loading }}</p>
                            <p v-else-if="!personFieldRows.length" class="muted" data-testid="person-fields-none">{{ t.setup.personFields.none }}</p>
                            <div v-if="personFieldRows.length" class="d-choices">
                                <label v-for="row in personFieldRows" :key="row.key" class="d-choice">
                                    <input
                                        type="checkbox"
                                        :checked="row.checked"
                                        :disabled="!row.checked && (!row.offered || draftPersonFields.length >= PERSON_FIELDS_MAX)"
                                        :data-testid="`person-field-${row.key}`"
                                        @change="togglePersonField(row.key, ($event.target as HTMLInputElement).checked)"
                                    >
                                    <span class="d-choice-text">
                                        <span>{{ row.name }}</span>
                                        <small>{{ row.note }}</small>
                                    </span>
                                </label>
                            </div>
                        </template>
                    </section>
                </template>

                <template v-if="page === 'musicians'">
                    <section class="d-card card" data-testid="musicians">
                        <p class="lead">{{ t.setup.musicians.lead }}</p>
                        <p v-if="!settingsLoaded" class="empty">{{ t.common.loading }}</p>
                        <p v-else-if="demo" class="muted">{{ t.setup.plan.demo }}</p>
                        <template v-else>
                            <p v-if="musicianGroupId !== null" data-testid="musician-group">
                                <strong>{{ t.setup.musicians.groupName }}:</strong> {{ groupNameById(musicianGroupId) }}
                                <span class="muted"> – {{ t.setup.musicians.holdsRights }}</span>
                            </p>
                            <p v-if="musicianGroupId !== null && musicianMembers" class="muted small" data-testid="musician-members">
                                {{ musicianMembers.length ? t.setup.musicians.members(musicianMembers) : t.setup.musicians.noMembers }}
                            </p>
                            <p v-if="personsAllowed === false" class="muted" data-testid="musician-by-hand">{{ t.setup.musicians.byHand }}</p>
                            <template v-else>
                                <label class="d-field">
                                    {{ t.setup.musicians.add }}
                                    <SelectMenu
                                        :model-value="undefined"
                                        :options="bandChoices.map((g) => ({ value: g.id, label: g.name }))"
                                        :placeholder="t.setup.musicians.choose"
                                        :disabled="!bandChoices.length || draftMusicianSources.length >= RELEASED_GROUPS_MAX"
                                        testid="musician-source-add"
                                        @update:model-value="addBandGroup"
                                    />
                                </label>
                                <p v-if="!draftMusicianSources.length" class="muted" data-testid="musician-sources-none">{{ t.setup.musicians.none }}</p>
                                <ul v-else class="released-groups">
                                    <li v-for="id in draftMusicianSources" :key="id" data-testid="musician-source">
                                        <span>{{ groupNameById(id) }}</span>
                                        <button class="d-btn" type="button" :aria-label="t.setup.musicians.withdraw(groupNameById(id))" data-testid="musician-source-remove" @click="removeBandGroup(id)">
                                            {{ t.common.remove }}
                                        </button>
                                    </li>
                                </ul>
                                <p v-if="musicianGroupId !== null" class="muted small" data-testid="musician-replace-hint">{{ t.setup.musicians.replaceHint }}</p>
                            </template>
                            <template v-if="musicianGroupId === null">
                                <p v-if="!createdGroupIds.length" class="muted" data-testid="musician-needs-assistant">{{ t.setup.musicians.needsAssistant }}</p>
                                <div v-else class="actions">
                                    <button
                                        class="d-btn d-btn--primary"
                                        type="button"
                                        :disabled="!assistant.allowed || settingsWritable === false || !catalog || controlCategoryId === null || assistant.running || foreignGroups.length > 0 || (createdTypeId ?? chosenTypeId) === null || !abilities.create.allowed"
                                        data-testid="add-musician-group"
                                        @click="addMusicianGroup"
                                    >
                                        {{ t.setup.musicians.button }}
                                    </button>
                                </div>
                                <BusyNote v-if="assistant.running" :text="t.setup.groups.working" />
                                <p v-if="settingsWritable === false" class="muted small" data-testid="musician-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                            </template>
                            <div v-else class="control-address" data-testid="musician-address">
                                <strong>{{ t.setup.musicians.address }}</strong>
                                <div class="control-address-row">
                                    <code class="url">{{ controlUrl() }}</code>
                                    <button class="d-btn" type="button" data-testid="musician-copy" @click="copyControlAddress">
                                        {{ musicianCopied ? t.setup.musicians.copied : t.setup.musicians.copy }}
                                    </button>
                                </div>
                                <QrCode :value="controlUrl()" :size="140" :label="t.controlQr.codeLabel" class="control-qr" />
                                <p class="muted small">{{ t.setup.musicians.addressNote }}</p>
                            </div>
                            <div class="rehearsal-release" data-testid="rehearsal-release">
                                <h3>{{ t.setup.musicians.rehearsal.title }}</h3>
                                <p class="muted">{{ t.setup.musicians.rehearsal.lead }}</p>
                                <p v-if="musicianGroupId === null" class="muted small" data-testid="rehearsal-needs-group">{{ t.setup.musicians.rehearsal.needsGroup }}</p>
                                <p v-else-if="!hasControlCategory" class="muted small" data-testid="rehearsal-needs-control">{{ t.setup.musicians.rehearsal.needsControl }}</p>
                                <p v-else-if="settingsWritable === false" class="muted small" data-testid="rehearsal-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                                <label class="d-field">
                                    {{ t.setup.musicians.rehearsal.screens }}
                                    <SelectMenu
                                        :model-value="undefined"
                                        :options="rehearsalScreenChoices"
                                        :placeholder="t.setup.musicians.rehearsal.screensChoose"
                                        :disabled="!rehearsalReady || !rehearsalScreenChoices.length || draftRehearsalScreens.length >= RELEASED_GROUPS_MAX"
                                        testid="rehearsal-screen-add"
                                        @update:model-value="releaseRehearsalScreen"
                                    />
                                </label>
                                <p v-if="!draftRehearsalScreens.length" class="muted" data-testid="rehearsal-screens-none">{{ t.setup.musicians.rehearsal.screensNone }}</p>
                                <ul v-else class="released-groups">
                                    <li v-for="id in draftRehearsalScreens" :key="id" data-testid="rehearsal-screen">
                                        <span>{{ screenNameById(id) }}</span>
                                        <button class="d-btn" type="button" :disabled="!rehearsalReady" :aria-label="t.setup.musicians.rehearsal.screenWithdraw(screenNameById(id))" data-testid="rehearsal-screen-remove" @click="withdrawRehearsalScreen(id)">
                                            {{ t.common.remove }}
                                        </button>
                                    </li>
                                </ul>
                                <label class="d-field">
                                    {{ t.setup.musicians.rehearsal.playlists }}
                                    <SelectMenu
                                        :model-value="undefined"
                                        :options="rehearsalPlaylistChoices"
                                        :placeholder="t.setup.musicians.rehearsal.playlistsChoose"
                                        :disabled="!rehearsalReady || !rehearsalPlaylistChoices.length || draftRehearsalPlaylists.length >= RELEASED_GROUPS_MAX"
                                        testid="rehearsal-playlist-add"
                                        @update:model-value="releaseRehearsalPlaylist"
                                    />
                                </label>
                                <p v-if="!rehearsalPlaylists" class="muted" data-testid="rehearsal-playlists-loading">{{ t.setup.musicians.rehearsal.playlistsLoading }}</p>
                                <p v-else-if="!rehearsalPlaylists.length" class="muted" data-testid="rehearsal-playlists-none-available">{{ t.setup.musicians.rehearsal.playlistsNoneAvailable }}</p>
                                <p v-else-if="!draftRehearsalPlaylists.length" class="muted" data-testid="rehearsal-playlists-none">{{ t.setup.musicians.rehearsal.playlistsNone }}</p>
                                <ul v-if="draftRehearsalPlaylists.length" class="released-groups">
                                    <li v-for="id in draftRehearsalPlaylists" :key="id" data-testid="rehearsal-playlist">
                                        <span>{{ rehearsalPlaylistNameById(id) }}</span>
                                        <button class="d-btn" type="button" :disabled="!rehearsalReady" :aria-label="t.setup.musicians.rehearsal.playlistWithdraw(rehearsalPlaylistNameById(id))" data-testid="rehearsal-playlist-remove" @click="withdrawRehearsalPlaylist(id)">
                                            {{ t.common.remove }}
                                        </button>
                                    </li>
                                </ul>
                                <p v-for="name in releasedNoSheet" :key="name" class="warn" role="status" data-testid="rehearsal-no-sheet">{{ t.setup.musicians.rehearsal.noSheet(name) }}</p>
                                <p v-if="unreleasedRehearsalPlaylists.length" class="muted small" data-testid="rehearsal-unreleased">{{ t.setup.musicians.rehearsal.unreleased(unreleasedRehearsalPlaylists) }}</p>
                                <p class="muted small">{{ t.setup.musicians.rehearsal.note }}</p>
                                <p class="muted small">{{ t.setup.musicians.rehearsal.gone }}</p>
                            </div>
                            <div class="rehearsal-release" data-testid="click-release">
                                <h3>{{ t.setup.musicians.click.title }}</h3>
                                <p class="muted">{{ t.setup.musicians.click.lead }}</p>
                                <label class="d-field">
                                    {{ t.setup.musicians.click.screens }}
                                    <SelectMenu
                                        :model-value="undefined"
                                        :options="clickScreenChoices"
                                        :placeholder="t.setup.musicians.click.screensChoose"
                                        :disabled="!rehearsalReady || !clickScreenChoices.length || draftClickScreens.length >= RELEASED_GROUPS_MAX"
                                        testid="click-screen-add"
                                        @update:model-value="releaseClickScreen"
                                    />
                                </label>
                                <p v-if="!draftClickScreens.length" class="muted" data-testid="click-screens-none">{{ t.setup.musicians.click.screensNone }}</p>
                                <ul v-else class="released-groups">
                                    <li v-for="id in draftClickScreens" :key="id" data-testid="click-screen">
                                        <span>{{ screenNameById(id) }}</span>
                                        <button class="d-btn" type="button" :disabled="!rehearsalReady" :aria-label="t.setup.musicians.click.screenWithdraw(screenNameById(id))" data-testid="click-screen-remove" @click="withdrawClickScreen(id)">
                                            {{ t.common.remove }}
                                        </button>
                                    </li>
                                </ul>
                                <p class="muted small">{{ t.setup.musicians.click.note }}</p>
                            </div>
                            <ul v-if="musicianRun.log.length" class="log" data-testid="musician-log">
                                <li v-for="(line, i) in musicianRun.log" :key="i">{{ line }}</li>
                            </ul>
                            <p v-if="musicianRun.error" class="error" role="alert" data-testid="musician-error">{{ musicianRun.error }}</p>
                        </template>
                    </section>
                </template>

                <template v-if="page === 'wiki'">
                    <section v-if="wikiCategory && !demo" class="d-card card" data-testid="wiki-menu">
                        <h2>{{ t.setup.wiki.title }}</h2>
                        <p class="muted">{{ t.setup.wiki.text(wikiCategory.name) }}</p>
                        <p data-testid="wiki-menu-state">
                            {{ t.setup.wiki.stateBefore }}
                            <strong>{{ wikiCategory.inMenu === false ? t.setup.wiki.stateHidden : t.setup.wiki.stateShown }}</strong>.
                        </p>
                        <p data-testid="wiki-owner" class="muted small">
                            <template v-if="wikiCategory.id === createdWikiCategoryId">{{ t.setup.wiki.ownerCreated }}</template>
                            <template v-else>{{ t.setup.wiki.ownerForeign }}</template>
                        </p>
                        <div class="actions">
                            <button class="d-btn" type="button" :disabled="wikiBusy" data-testid="wiki-menu-toggle" @click="toggleWikiMenu">
                                {{ wikiCategory.inMenu === false ? t.setup.wiki.showAgain : t.setup.wiki.hide }}
                            </button>
                        </div>
                        <p v-if="wikiError" class="error" role="alert">{{ wikiError }}</p>
                    </section>
                    <p v-else class="empty" data-testid="wiki-empty">
                        <template v-if="demo">{{ t.setup.wiki.demo }}</template>
                        <template v-else>{{ t.setup.wiki.missing(WIKI_CATEGORY_NAME) }}</template>
                    </p>
                </template>

                <section v-if="page === 'tv'" class="d-card card tv" data-testid="tv-address">
                    <h2>{{ t.setup.tv.formTitle }}</h2>
                    <p class="muted">{{ t.setup.tv.text }}</p>
                    <p v-if="!screens.length" class="muted small">{{ t.setup.tv.noScreens }}</p>
                    <form v-else class="tv-form" autocomplete="off" @submit.prevent="createTvAddress">
                        <label class="d-field">
                            {{ t.setup.tv.screen }}
                            <SelectMenu
                                :model-value="device.slug"
                                :options="screens.map((screen) => ({ value: screen.slug, label: screen.name }))"
                                testid="tv-screen"
                                @update:model-value="device.slug = String($event)"
                            />
                        </label>
                        <label class="d-field">
                            {{ t.setup.tv.username }}
                            <input
                                v-model="device.username"
                                type="text"
                                autocapitalize="off"
                                spellcheck="false"
                                autocomplete="off"
                                data-testid="tv-username"
                            >
                        </label>
                        <label class="d-field">
                            {{ t.setup.tv.password }}
                            <input v-model="device.password" type="password" autocomplete="new-password" data-testid="tv-password">
                        </label>
                        <div class="actions tv-actions">
                            <button
                                class="d-btn d-btn--primary"
                                type="submit"
                                :disabled="device.busy || !device.username.trim() || !device.password"
                                data-testid="tv-create"
                            >
                                {{ t.setup.tv.create }}
                            </button>
                            <button class="d-btn" type="button" :disabled="!device.slug" data-testid="tv-screen-settings" @click="openScreenSettings">
                                {{ t.setup.tv.screenSettings }}
                            </button>
                            <span v-if="device.busy" class="muted">{{ t.setup.tv.signingIn }}</span>
                        </div>
                    </form>
                    <p class="muted small">{{ t.setup.tv.note }}</p>
                    <p v-if="device.error" class="error" role="alert" data-testid="tv-error">{{ device.error }}</p>
                    <div v-if="device.url" class="tv-result" data-testid="tv-result">
                        <code class="url">{{ device.url }}</code>
                        <button class="d-btn" type="button" data-testid="tv-copy" @click="copyTvAddress">
                            {{ device.copied ? t.setup.tv.copied : t.setup.tv.copy }}
                        </button>
                        <p class="d-banner d-banner--warning small">
                            <strong>{{ t.setup.tv.keyTitle }}</strong> {{ t.setup.tv.keyText(device.personId) }}
                        </p>
                    </div>
                </section>
                <ScreenSettingsDialog
                    v-if="page === 'tv' && configuringScreen && repository"
                    :screen="configuringScreen"
                    :repository="repository"
                    :author="settingsAuthor ?? ''"
                    @close="configuringScreen = null"
                    @saved="screenSettingsSaved"
                />
            </template>
            <p v-if="page === 'overview'" class="muted small version" data-testid="app-version">
                {{ t.setup.version.before(APP_VERSION) }}
                <RouterLink :to="{ name: 'about' }">{{ t.about.title }}</RouterLink>{{ t.setup.version.after }}
            </p>
        </div>

        <RefreshRightsDialog
            v-if="refreshDialog"
            :groups="refreshDialog.state.groups"
            @close="refreshDialog = null"
            @confirm="confirmRefresh"
        />
        <RemoveSetupDialog
            v-if="removeDialog"
            :groups="removeDialog.groups"
            :own-member-of="removeDialog.ownMemberOf"
            :device-accounts="removeDialog.deviceAccounts"
            :device-group-name="removeDialog.deviceGroupName"
            :wiki-category-name="wikiCategory?.name"
            @close="removeDialog = null"
            @confirm="confirmRemoveSetup"
        />
    </ModulePage>
</template>

<style scoped>
.setup {
    display: grid;
    gap: var(--d-space-4);
}
.sides {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
    gap: var(--d-space-4);
}
/* One column of whole rows: symbol, title and sentence, the mark, the arrow. */
.cards {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--d-space-3);
}
.cards + .cards {
    margin-top: var(--d-space-3);
}
.cards-title {
    margin: 0;
    color: var(--d-text-muted);
    font-size: 1em;
    font-weight: var(--d-weight-heading);
}
/* The finer points under a short text, for whoever wants them. */
.more-info summary {
    width: fit-content;
    color: var(--d-accent);
    cursor: pointer;
}
.setup .more-info p {
    margin: var(--d-space-2) 0 0;
    color: var(--d-text-muted);
}
@media (pointer: coarse) {
    .more-info summary {
        padding: 10px 0;
    }
}
.settings-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--d-space-3) var(--d-space-4);
    padding: var(--d-space-4) var(--d-space-5);
    color: inherit;
    text-decoration: none;
    transition: box-shadow var(--d-transition);
}
.settings-card:hover {
    box-shadow: var(--d-shadow-card-hover);
}
/* A card whose function waits for something else (Plan.md 121): visible, but neither link nor hover. */
.settings-card--dim {
    opacity: 0.55;
}
.settings-card--dim:hover {
    box-shadow: none;
}
.settings-card-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--d-radius-lg);
    background: var(--d-accent-pale);
    color: var(--d-accent);
}
.settings-card-body {
    display: grid;
    flex: 1;
    gap: var(--d-space-1);
    min-width: 0;
}
.settings-card-body h3 {
    margin: 0;
    font-size: 1.15em;
    font-weight: var(--d-weight-heading);
}
.settings-card-body p {
    margin: 0;
}
.settings-card-forward {
    flex: none;
    color: var(--d-text-muted);
}
/* A phone has no room for the mark beside the words: it stands under them. */
@media (max-width: 40rem) {
    .settings-card {
        grid-template-columns: auto minmax(0, 1fr) auto;
        padding: var(--d-space-4);
    }
    .settings-card-icon {
        grid-row: 1 / span 2;
    }
    .settings-card .status {
        grid-column: 2;
        grid-row: 2;
        justify-self: start;
    }
    .settings-card-forward {
        grid-column: 3;
        grid-row: 1 / span 2;
    }
}
/* The mark beside a card's title: calm green, amber where names go public or something waits, grey otherwise. */
.status {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: var(--d-size-sm);
    font-weight: var(--d-weight-normal);
}
.status--ok {
    background: color-mix(in oklab, var(--d-success) 16%, var(--d-surface));
    color: color-mix(in oklab, var(--d-success) 55%, var(--d-text));
}
.status--warn {
    background: var(--d-warning-pale);
    color: color-mix(in oklab, var(--d-warning) 35%, var(--d-text));
}
.status--neutral {
    background: var(--d-workspace);
    color: var(--d-text-muted);
}
.back {
    justify-self: start;
    padding: 0 var(--d-space-3) 0 var(--d-space-2);
}
.card {
    display: grid;
    align-content: start;
    gap: var(--d-space-3);
    padding: var(--d-space-5);
    scroll-margin-top: var(--d-space-4);
}
.card h2 {
    margin: 0;
    font-size: 1.15em;
    font-weight: var(--d-weight-heading);
}
.card p {
    margin: 0;
}
.ok {
    color: var(--d-success);
    font-size: var(--d-size-sm);
}
.checks {
    margin: 4px 0 0;
}
.check-group {
    border-top: 1px solid var(--d-divider);
}
.check-group:last-child {
    border-bottom: 1px solid var(--d-divider);
}
.check-group summary {
    display: grid;
    gap: 4px;
    min-height: 44px;
    padding: 8px 0;
    list-style: none;
    cursor: pointer;
}
.check-group summary::-webkit-details-marker {
    display: none;
}
.check-group summary:focus-visible {
    outline: 2px solid var(--d-accent);
    outline-offset: 2px;
}
.check-group-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-height: 28px;
}
.check-group-summary {
    margin-left: auto;
    font-size: var(--d-size-sm);
}
.check-group .chevron {
    color: var(--d-text-muted);
    transition: transform 0.15s;
}
.check-group:not([open]) .chevron {
    transform: rotate(-90deg);
}
.check-list {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.check-list {
    padding: 0 0 12px;
}
.check-list li {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr);
    gap: 6px;
    align-items: start;
    overflow-wrap: anywhere;
}
.check-list small {
    display: block;
}
.symbol {
    display: inline-grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    color: #fff;
    font-size: 12px;
    font-weight: var(--d-weight-normal);
}
.check--ok .symbol {
    background: var(--d-success);
}
.check--warn .symbol {
    background: var(--d-warning);
}
.check--fail .symbol {
    background: var(--d-danger);
}
.check--info .symbol {
    background: var(--d-text-muted);
}
.assistant .actions {
    margin: 0;
}
.plan ul,
.log {
    margin: 4px 0 8px;
    padding-left: 20px;
}
.warn {
    color: var(--d-text);
}
.actions {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 20px 0 8px;
}
/* In the grid, margins add to the gap instead of collapsing: its gap alone spaces the page. */
.setup > .actions,
.setup > p {
    margin: 0;
}
.muted {
    color: var(--d-text-muted);
}
.empty {
    margin: 0;
    color: var(--d-text-muted);
    font-size: var(--d-size-sm);
}
.small {
    font-size: var(--d-size-sm);
}
.error {
    color: var(--d-danger);
}
.released-groups {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.released-groups li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}
.privacy-alert {
    padding: 14px 16px;
    border: 1px solid var(--d-danger);
    border-left-width: 4px;
    border-radius: var(--d-radius);
    background: var(--d-danger-pale);
}
.privacy-alert h2 {
    margin: 0 0 6px;
    color: var(--d-danger);
}
.privacy-alert p {
    margin: 0;
}
.privacy-alert p + p {
    margin-top: 6px;
}
.actions {
    flex-wrap: wrap;
}
.version {
    margin-top: 24px;
}
.tv-form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
    gap: 12px;
    align-items: end;
}
.tv-actions {
    grid-column: 1 / -1;
    margin: 0;
}
.tv-result {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
}
.tv-result .url {
    overflow-wrap: anywhere;
    font-size: var(--d-size-sm);
}
.tv-result .d-banner {
    grid-column: 1 / -1;
}
/* The address of the phone page (Plan.md 121 E3): heading, then address and copy in one row, the note below. */
.control-address {
    display: flex;
    flex-direction: column;
    gap: var(--d-space-1);
    margin-top: var(--d-space-3);
}
.control-address-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--d-space-2);
}
.control-address-row .url {
    overflow-wrap: anywhere;
}
</style>
