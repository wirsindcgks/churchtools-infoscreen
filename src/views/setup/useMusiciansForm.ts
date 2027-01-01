import { computed, reactive, ref, watch } from 'vue';
import { controlUrl } from '../../designer/player-url';
import { useConfirm } from '../../designer/useConfirm';
import { t } from '../../i18n/designer';
import { ValueTooLargeError } from '../../model/read';
import type { ScreenDoc, SettingsDoc } from '../../model/schema';
import { canManagePermissions, groupMemberNames, loadGroups, type GroupSummary } from '../../setup/load';
import { churchToolsMusicianApi, provisionMusicians, updateMusicianSources } from '../../setup/musicians';
import { GROUP_NAMES, planProvisioning, type GroupSpec, type ProvisionApi } from '../../setup/provision';
import { catalogOutdated, releasedWithoutSheet } from '../../setup/rehearsal-catalog';
import { releasedClickScreens, releasedRehearsalScreens } from '../../setup/settings-doc';
import { RELEASED_GROUPS_MAX, sameIds, sortedIds } from './lists';
import type { SettingsForm } from './setup-context';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';

/**
 * The page „Musiker" (Plan.md 121 E3): the band groups of the musicians' group, and what the musicians may do from the phone
 * (rehearsals, Plan.md 125 A; click steering, Plan.md 124 B).
 */
export function useMusiciansForm(core: SetupCore, { check }: Pick<SetupChecks, 'check'>) {
    const { page, data, admin, demo, settingsLoaded, settingsWritable, screens, groups, createdGroupIds, createdTypeId, chosenTypeId, typeName, groupNameById, musicianGroupId, musicianSourceGroupIds, rehearsalScreenIds, rehearsalPlaylistIds, clickScreenIds, hasControlCategory, assistant, computePlan, planInput, persistSettings, explain, explainSave, lockAwareApi } = core;
    const { confirm } = useConfirm();

    /** The choice of band groups on the page until „Speichern". */
    const draftMusicianSources = ref<number[]>([]);
    /** Whether this person may "Personen verwalten" – the automatic membership needs it; `undefined` while unknown. */
    const personsAllowed = ref<boolean | undefined>(undefined);
    /**
     * The release for the rehearsal override (Plan.md 125 A): screens and rehearsal presentations the musicians may choose from the
     * phone, the choice on the page until „Speichern“. The presentations are read when the page opens – they take two reads.
     */
    const draftRehearsalScreens = ref<string[]>([]);
    const draftRehearsalPlaylists = ref<string[]>([]);
    /** The screens released for the click steering (Plan.md 124 B), the choice on the page until „Speichern“. */
    const draftClickScreens = ref<string[]>([]);
    /** The presentations with a rehearsal sheet (`isRehearsalSheet`); null until read. */
    const rehearsalPlaylists = ref<{ id: string; name: string }[] | null>(null);
    /** Names of the released presentations that have lost their rehearsal sheet (Plan.md 135 D); they fall out of the release, the page warns. */
    const releasedNoSheet = ref<string[]>([]);
    /** What the last run on the page „Musiker" reported. */
    const musicianRun = reactive({ ran: false, log: [] as string[], error: null as string | null });
    async function loadPersonsAllowed(): Promise<void> {
        personsAllowed.value = await canManagePermissions().catch(() => undefined);
    }

    /** Takes over what was read on arrival. */
    function read(list: GroupSummary[], screenList: ScreenDoc[], settings: SettingsDoc | null): void {
        musicianSourceGroupIds.value = sortedIds(settings?.musicianSourceGroupIds ?? [], new Set(list.map((g) => g.id)));
        draftMusicianSources.value = [...musicianSourceGroupIds.value];
        rehearsalScreenIds.value = releasedRehearsalScreens(settings, screenList);
        draftRehearsalScreens.value = [...rehearsalScreenIds.value];
        rehearsalPlaylistIds.value = [...(settings?.rehearsalPlaylistIds ?? [])];
        draftRehearsalPlaylists.value = [...rehearsalPlaylistIds.value];
        clickScreenIds.value = releasedClickScreens(settings, screenList);
        draftClickScreens.value = [...clickScreenIds.value];
    }

    /** The group is gone with the setup: nothing stays chosen. */
    function clearSources(): void {
        draftMusicianSources.value = [];
    }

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
        if (!data.repository || !data.catalog || typeId === null) return;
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

    /** Whether the choice of screens or presentations for the rehearsal or of the click screens differs from the stored one – only where the page lets it be changed. */
    function rehearsalDirty(): boolean {
        return (
            rehearsalReady.value &&
            (!sameIds(draftRehearsalScreens.value, rehearsalScreenIds.value) ||
                !sameIds(draftRehearsalPlaylists.value, rehearsalPlaylistIds.value) ||
                !sameIds(draftClickScreens.value, clickScreenIds.value))
        );
    }

    /** The choice needs the musicians' group and the category `steuerung` (the list goes there), and the right to save the settings. */
    const rehearsalReady = computed(() => musicianGroupId.value !== null && hasControlCategory.value && settingsWritable.value !== false);

    /** Ticks or unticks a screen or a presentation; a full list takes no more. */
    function toggled(ids: string[], id: string, on: boolean): string[] {
        if (!on) return ids.filter((x) => x !== id);
        return ids.includes(id) || ids.length >= RELEASED_GROUPS_MAX ? ids : [...ids, id];
    }

    const mayTick = (ids: string[], id: string): boolean => rehearsalReady.value && (ids.includes(id) || ids.length < RELEASED_GROUPS_MAX);

    async function loadRehearsalPlaylists(): Promise<void> {
        if (!data.repository || demo.value || page.value !== 'musicians' || rehearsalPlaylists.value) return;
        const read = await data.repository.listPlaylistsBySheet().catch((e: unknown) => {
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
        if (catalogKept || !data.repository || demo.value || admin.value !== true || !rehearsalReady.value || !known || !settingsLoaded.value) return;
        catalogKept = true;
        try {
            const wanted = {
                screens: screens.value.filter((sc) => rehearsalScreenIds.value.includes(sc.id)).map((sc) => ({ id: sc.id, name: sc.name })),
                playlists: known.filter((p) => rehearsalPlaylistIds.value.includes(p.id)),
                clickScreens: screens.value.filter((sc) => clickScreenIds.value.includes(sc.id)).map((sc) => ({ id: sc.id, name: sc.name })),
            };
            if (!catalogOutdated(await data.repository.readRehearsalCatalog(), wanted)) return;
            await data.repository.writeRehearsalCatalog({ kind: 'rehearsalCatalog', ...wanted, at: new Date().toISOString() });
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
        if (!data.repository) return;
        const known = rehearsalPlaylists.value ?? (await data.repository.listRehearsalPlaylists());
        rehearsalPlaylists.value = known;
        const nextScreens = screens.value.filter((sc) => draftRehearsalScreens.value.includes(sc.id));
        const nextPlaylists = known.filter((p) => draftRehearsalPlaylists.value.includes(p.id));
        const nextClick = screens.value.filter((sc) => draftClickScreens.value.includes(sc.id));
        try {
            await data.repository.writeRehearsalCatalog({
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

    const musicianCopied = ref(false);

    async function copyControlAddress(): Promise<void> {
        try {
            await navigator.clipboard.writeText(controlUrl());
            musicianCopied.value = true;
        } catch {
            // Without clipboard access the address stays visible for copying by hand.
        }
    }

    // Before the group exists the choice waits for „Musikergruppe anlegen“, not for „Speichern“.
    const dirty = computed(() => (musicianGroupId.value !== null && !sameIds(draftMusicianSources.value, musicianSourceGroupIds.value)) || rehearsalDirty());
    function discard(): void {
        draftMusicianSources.value = [...musicianSourceGroupIds.value];
        draftRehearsalScreens.value = [...rehearsalScreenIds.value];
        draftRehearsalPlaylists.value = [...rehearsalPlaylistIds.value];
        draftClickScreens.value = [...clickScreenIds.value];
    }
    async function save(): Promise<void> {
        if (musicianGroupId.value !== null && !sameIds(draftMusicianSources.value, musicianSourceGroupIds.value)) await saveMusicianSources();
        if (rehearsalDirty()) {
            await saveRehearsal();
            // Other screens need other rights: plan and check anew.
            computePlan();
            void Promise.all([check('designer'), check('device')]);
        }
    }

    return {
        dirty,
        discard,
        save,
        read,
        clearSources,
        loadPersonsAllowed,
        personsAllowed,
        musicianMembers,
        musicianRun,
        draftMusicianSources,
        bandChoices,
        addBandGroup,
        removeBandGroup,
        addMusicianGroup,
        draftRehearsalScreens,
        draftRehearsalPlaylists,
        draftClickScreens,
        rehearsalPlaylists,
        releasedNoSheet,
        toggled,
        mayTick,
        loadRehearsalPlaylists,
        keepRehearsalCatalog,
        musicianCopied,
        copyControlAddress,
    } satisfies SettingsForm & Record<string, unknown>;
}
