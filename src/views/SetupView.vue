<script setup lang="ts">
import { churchtoolsClient } from '@churchtools/churchtools-client';
import { computed, onBeforeUnmount, onMounted, provide, ref, watch, type Component } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import type { ServiceGroupResponse } from '../appointments/services';
import { EXTENSION_KEY } from '../config';
import { fetchCalendars, fetchPublicCalendars, fetchResourceMasterdata, fetchServiceGroups } from '../ct/api';
import { instanceBaseUrl } from '../ct/client';
import { isAdministrator } from '../designer/administrator';
import Icon, { type IconName } from '../designer/Icon.vue';
import ModulePage from '../designer/ModulePage.vue';
import PageHeader from '../designer/PageHeader.vue';
import RefreshRightsDialog from '../designer/RefreshRightsDialog.vue';
import RemoveSetupDialog from '../designer/RemoveSetupDialog.vue';
import { maySaveSettings, type ModulePermissions } from '../designer/rights';
import { useConfirm } from '../designer/useConfirm';
import { t } from '../i18n/designer';
import { pickCategory, type WikiCategory } from '../media/wiki';
import { roomsOf } from '../rooms/normalize';
import { loadAuthCatalog } from '../setup/catalog';
import { loadGroupPermissions, loadGroups, loadGroupTypes } from '../setup/load';
import { defaultGroupTypeId } from '../setup/provision';
import { getRepository } from '../store/backend';
import type { CategoryKey } from '../store/screen-repository';
import { SETUP_KEY, type FormPage, type SettingsForm, type SetupPage } from './setup/setup-context';
import SetupCalendars from './setup/SetupCalendars.vue';
import SetupGroups from './setup/SetupGroups.vue';
import SetupMusicians from './setup/SetupMusicians.vue';
import SetupOverview from './setup/SetupOverview.vue';
import SetupPeople from './setup/SetupPeople.vue';
import SetupRooms from './setup/SetupRooms.vue';
import SetupServices from './setup/SetupServices.vue';
import SetupTv from './setup/SetupTv.vue';
import SetupWiki from './setup/SetupWiki.vue';
import { useAssistant } from './setup/useAssistant';
import { useCalendarsForm } from './setup/useCalendarsForm';
import { useGroupsForm } from './setup/useGroupsForm';
import { useMusiciansForm } from './setup/useMusiciansForm';
import { usePeopleForm } from './setup/usePeopleForm';
import { useRoomsForm } from './setup/useRoomsForm';
import { useServicesForm } from './setup/useServicesForm';
import { useSetupChecks } from './setup/useSetupChecks';
import { useSetupCore } from './setup/useSetupCore';
import { useTvAddress } from './setup/useTvAddress';

const { confirm, notice } = useConfirm();
const router = useRouter();

/**
 * One component for all addresses of the settings (Plan.md 36): what the page shows follows
 * from the route name; each page is a component of its own in `setup/` (Plan.md 161 I).
 * `RouterView` keeps the same instance across all routes, so `onMounted` loads once,
 * whichever page one starts on or moves to – and what a page holds survives a move to another one.
 */
const route = useRoute();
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
const PAGES: Record<SetupPage, Component> = {
    overview: SetupOverview,
    groups: SetupGroups,
    tv: SetupTv,
    wiki: SetupWiki,
    services: SetupServices,
    rooms: SetupRooms,
    calendars: SetupCalendars,
    people: SetupPeople,
    musicians: SetupMusicians,
};

const core = useSetupCore(page);
const { data, groups, selected, savedGroups, error, admin, demo, settingsLoaded, screens, wikiCategory, wikiCategoryIdKnown, assistant, abilities, plan, settingsWritable, createdGroupIds, createdTypeId, chosenTypeId, createdWikiCategoryId, groupPermissions, groupTypes, peopleGroupId, peopleDeviceIds, musicianGroupId, hasControlCategory, loadPersonFields, computePlan, persistSettings, rememberFields, explain, explainSave } = core;
const checks = useSetupChecks(core);
const { check } = checks;
const forms = {
    groups: useGroupsForm(core, checks),
    services: useServicesForm(core),
    rooms: useRoomsForm(core, checks),
    calendars: useCalendarsForm(core, checks),
    people: usePeopleForm(core, checks),
    musicians: useMusiciansForm(core, checks),
};
const actions = useAssistant(core, checks, forms.musicians.clearSources);
const { refreshDialog, updateRights, confirmRefresh, removeDialog, confirmRemoveSetup } = actions;
const tv = useTvAddress(core);
provide(SETUP_KEY, { core, checks, actions, forms, tv });

/**
 * The pages with a choice save like the design page (2026-10-15): the choice waits for „Speichern" in the
 * head, „Verwerfen" brings back what is stored. Before, groups waited for a button below, services and rooms
 * saved at every click.
 */
const FORMS: Record<FormPage, SettingsForm> = forms;
const FORM_PAGES = Object.keys(FORMS) as FormPage[];
const formPage = computed<FormPage | null>(() => ((FORM_PAGES as SetupPage[]).includes(page.value) ? (page.value as FormPage) : null));
const formState = ref<'idle' | 'saving' | 'saved'>('idle');

const formDirty = computed(() => (formPage.value ? FORMS[formPage.value].dirty.value : false));
const anyDirty = (): boolean => FORM_PAGES.some((form) => FORMS[form].dirty.value);

function discardForm(form: FormPage): void {
    FORMS[form].discard();
    if (formState.value !== 'saving') formState.value = 'idle';
}

/** What the plan grants, and the rooms it reads – compared around a save, so a change the groups need new rights for says so. */
const rightsSignature = (): string => JSON.stringify({ plan: plan.value, rooms: data.rooms.map((r) => r.id) });

async function saveForm(): Promise<void> {
    const form = formPage.value;
    if (!form || !data.repository || formState.value === 'saving') return;
    // Releasing person fields asks first, before anything counts as saving.
    if (form === 'people' && !(await forms.people.confirmSave())) return;
    formState.value = 'saving';
    error.value = null;
    const before = rightsSignature();
    try {
        await FORMS[form].save();
        formState.value = 'saved';
    } catch (e) {
        formState.value = 'idle';
        error.value = explainSave(e);
        return;
    }
    // The people page has set the rights in the same step; only a failure of that part needs a word.
    if (form === 'people') {
        if (forms.people.rightsNotice.value) await notice(forms.people.rightsNotice.value);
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
    for (const form of FORM_PAGES) discardForm(form);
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

onMounted(async () => {
    try {
        admin.value = await isAdministrator();
        if (!admin.value) return;
        const handle = await getRepository();
        const repository = handle.repository;
        data.repository = repository;
        demo.value = handle.demo;
        if (page.value === 'services') void forms.services.loadServices();
        if (page.value === 'people') void loadPersonFields();
        // The device check names a missing room type: it waits for this read below.
        const roomTypesRead = forms.rooms.loadRoomTypes();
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
        tv.device.slug = screenList[0]?.slug ?? '';
        groups.value = list;
        data.wikiNames = new Map(wikiCategories.map((c) => [c.id, c.name]));
        wikiCategory.value = pickCategory(wikiCategories, settings);
        data.wikiCategoryId = wikiCategory.value?.id ?? null;
        // Kept by id from now on, so renaming the area in the wiki loses nothing (Plan.md 84, G58).
        if (admin.value && !demo.value && settings && data.wikiCategoryId !== null && settings.wikiCategoryId !== data.wikiCategoryId) {
            await persistSettings({ wikiCategoryId: data.wikiCategoryId }).catch((e: unknown) => console.warn('Wiki-Bereich nicht vermerkt:', e));
        }
        wikiCategoryIdKnown.value = data.wikiCategoryId !== null;
        settingsLoaded.value = true;
        void forms.musicians.loadRehearsalPlaylists();
        data.calendars = calendarList;
        data.publicCalendarIds = publicCalendars.map((c) => c.id);
        forms.calendars.read(calendarList, data.publicCalendarIds, settings);
        forms.people.read(list, settings);
        data.usedCalendarIds = used;
        data.rooms = resources ? roomsOf(resources, settings?.roomTypeIds) : [];
        data.usedRoomIds = usedRooms;
        data.appointmentRooms = roomsAtAppointments;
        data.serviceCalendarIds = serviceCalendars;
        data.agendaCalendarIds = agendaCalendars;
        data.agendaServiceGroupIds = agendaGroups;
        data.serviceGroupList = serviceGroupRead;
        data.videoInUse = videos;
        data.peopleInUse = people;
        data.songsheetInUse = songsheets;
        selected.designer = settings?.designerGroupId ?? null;
        selected.device = settings?.deviceGroupId ?? null;
        peopleGroupId.value = settings?.peopleGroupId ?? null;
        musicianGroupId.value = settings?.musicianGroupId ?? null;
        forms.musicians.read(list, screenList, settings);
        peopleDeviceIds.value = settings?.peopleDeviceIds ?? [];
        Object.assign(savedGroups, selected);
        createdGroupIds.value = settings?.createdGroupIds ?? [];
        // Known from the settings read above; `loadServices` reads them again before the list can change anything.
        forms.services.allowedServices.value = settings?.allowedServiceIds ?? [];
        const merkmal = types ? defaultGroupTypeId(types) : null;
        createdTypeId.value = settings?.createdGroupTypeId ?? merkmal;
        chosenTypeId.value = merkmal;
        createdWikiCategoryId.value = settings?.createdWikiCategoryId ?? null;
        rememberFields();
        if (!demo.value) {
            // Without these the assistant only explains; the page itself still works.
            // An administrator's visit creates the category of the signs of life, if it is missing (Plan.md 59).
            const statusId = (admin.value ? repository.ensureStatusCategory() : repository.statusCategoryId()).catch(() => null);
            const controlId = (admin.value ? repository.ensureControlCategory() : repository.controlCategoryId()).catch(() => null);
            const draftsId = (admin.value ? repository.drafts.ensureCategory() : repository.drafts.categoryId()).catch(() => null);
            const changelogId = (admin.value ? repository.changelog.ensureCategory() : repository.changelog.categoryId()).catch(() => null);
            let visible: Partial<Record<CategoryKey, number>>;
            [visible, data.catalog] = await Promise.all([repository.visibleCategories(), loadAuthCatalog().catch(() => null)]);
            const status = await statusId;
            const drafts = await draftsId;
            const changelog = await changelogId;
            data.controlCategoryId = await controlId;
            hasControlCategory.value = data.controlCategoryId !== null;
            data.categories = {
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
            await forms.musicians.loadPersonsAllowed();
            await forms.people.findOrphanPeople();
            await churchtoolsClient
                .get<Record<string, unknown>>('/permissions/global')
                .then((global) => {
                    settingsWritable.value = maySaveSettings(global[EXTENSION_KEY] as Partial<ModulePermissions> | undefined, data.categories.settings);
                })
                .catch(() => undefined);
            await forms.musicians.keepRehearsalCatalog();
        }
    } catch (e) {
        error.value = explain(e);
    }
});

// RouterView keeps this instance: arriving on the page later loads the services then.
watch(page, (now) => {
    if (now === 'services' && admin.value) void forms.services.loadServices();
    if (now === 'people' && admin.value) void loadPersonFields();
});

/** Which build is installed (Plan.md, 12). */
const APP_VERSION = __APP_VERSION__;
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

                <component :is="PAGES[page]" />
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

<style scoped src="./setup/settings-page.css"></style>
<style scoped>
.setup {
    display: grid;
    gap: var(--d-space-4);
}
.back {
    justify-self: start;
    padding: 0 var(--d-space-3) 0 var(--d-space-2);
}
.ok {
    color: var(--d-success);
    font-size: var(--d-size-sm);
}
.version {
    margin-top: 24px;
}
</style>
