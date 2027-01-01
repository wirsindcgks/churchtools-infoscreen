/**
 * Stores screens as several KV values (Plan.md, E):
 *
 * - `screens`   one index value per screen (slug, stage, revision) – the administrators'
 * - `playlists` one value per playlist, one schedule per screen, the theme and the templates (1.41) – the designers'
 * - `slides`    one value per slide; slides are referenced, never owned
 *
 * Playlists stand on their own (schema 1.4): screens choose them through
 * their schedule, and one playlist may run on several screens.
 *
 * Saving writes several values without a transaction. The index is written
 * last, so a save that breaks off halfway leaves the old screen visible
 * instead of a broken one. Concurrent edits are detected through `revision`,
 * not prevented: between reading and writing a window remains (Risiko 6).
 */
import { needsAppointmentRooms } from '../appointments/rooms';
import { appointmentServiceIds } from '../appointments/services';
import { httpStatus } from '../ct/client';
import { CONTROL_CATEGORY, controlsByEvent, latestClick, latestOverride, planClickWrite, overridesByScreen, planOverrideWrite, latestRehearsal, latestRehearsalCatalog, planControlWrite, planRehearsalCatalogWrite, planRehearsalWrite, type ClickDoc, type ControlDoc, type OverrideDoc, type RehearsalCatalogDoc, type RehearsalDoc } from '../agenda/control';
import { rehearsalPlaylists } from '../agenda/songsheet';
import { heartbeatTime, readHeartbeat, type HeartbeatDoc } from '../model/heartbeat';
import { fitPositionSlides, readPosition, type PositionDoc } from '../model/position';
import {
    MAX_VALUE_LENGTH,
    ValueTooLargeError,
    readMedia,
    withOwnAddresses,
    withOwnFonts,
    readPlaylistOrSchedule,
    readScreen,
    readSettings,
    readSlide,
    SchemaTooNewError,
    serialize,
    type ReadIssue,
    type ReadResult,
} from '../model/read';
import { embeddedPlaylistIds, shownSlideIds, shownStand } from '../model/embeds';
import { playlistStand } from '../model/stand';
import { agendaRuleCalendars } from '../player/schedule';
import { expandTemplates, templateIdsOf } from '../model/templates';
import {
    ALERT_ID,
    bannerKey,
    blockCalendarIds,
    CUSTOM_FONT_PREFIX,
    INTERACTION_WAIT_SECONDS,
    playlistIdsOf,
    sameStage,
    SCHEMA_VERSION,
    scheduleIdFor,
    stampBanner,
    withPlaylistDefaults,
    withSchedule,
    type AlertDoc,
    type AnyDoc,
    type Banner,
    type MediaDoc,
    type PlaylistBundle,
    type PlaylistDoc,
    type ScheduleDoc,
    type ScheduleRule,
    type ScreenBundle,
    type ScreenDoc,
    type SettingsDoc,
    type SlideDoc,
    type TemplateDoc,
    THEME_ID,
    type ThemeDoc,
} from '../model/schema';
import { GuardedKv } from './guarded-kv';
import type { KvBackend, KvCategory, KvValue } from './kv';
import { LOCALE, tp } from '../i18n/player';
import { tr } from '../i18n/repository';
import { ChangelogStore, type ChangeEntry } from './changelog';
import { DraftStore, playlistContent } from './drafts';
import { createQueue } from './write-queue';

export const CATEGORIES = {
    screens: { name: 'Screens', description: 'Infoscreen: ein Index-Wert je Screen' },
    playlists: { name: 'Playlists', description: 'Infoscreen: Reihenfolge der Slides' },
    slides: { name: 'Slides', description: 'Infoscreen: eine Slide mit ihren Blöcken' },
    media: { name: 'Medien', description: 'Infoscreen: Verweise auf ChurchTools-Dateien' },
    settings: { name: 'Einstellungen', description: 'Infoscreen: modulweite Einstellungen' },
} as const;

export type CategoryKey = keyof typeof CATEGORIES;

/**
 * The signs of life of the screens (Plan.md 59). Not in {@link CATEGORIES} on purpose: those are created
 * by whoever opens the designer or player first, and a device without the right to create categories
 * would get a `403` and stand still. This one is found by its shorty and created only by an administrator.
 */
export const STATUS_CATEGORY = {
    shorty: 'status',
    name: 'Status',
    description: 'Infoscreen: ein Lebenszeichen je Screen',
} as const;

/** The one settings document of a module. */
const SETTINGS_ID = 'settings';
/**
 * The settings of an interactive screen (Plan.md 127 B) with what a missing one means; a change to any of them is one word
 * "Bedienung" in the history – compared with these, so the first save of an older screen does not count as one.
 */
const INTERACTION_DEFAULTS = {
    interactive: false,
    interactionWaitSeconds: INTERACTION_WAIT_SECONDS,
    interactionArrows: 'always',
    presenterKeys: false,
} as const;
const INTERACTION_KEYS = Object.keys(INTERACTION_DEFAULTS) as (keyof typeof INTERACTION_DEFAULTS)[];

/** Unused slides younger than this may belong to a save in progress and are kept. */
export const ORPHAN_GRACE_MS = 60 * 60 * 1000;

export class ScreenNotFoundError extends Error {
    constructor(readonly slug: string) {
        super(tp.screenNotFound(slug));
        this.name = 'ScreenNotFoundError';
    }
}

export class SlugTakenError extends Error {
    constructor(readonly slug: string) {
        super(tr.slugTaken(slug));
        this.name = 'SlugTakenError';
    }
}

/** What someone else saved in between – enough to ask which version should count. */
export interface ConflictInfo {
    name: string;
    revision: number;
    updatedBy?: string;
    updatedAt?: string;
}

export class ConflictError extends Error {
    constructor(readonly current: ConflictInfo) {
        super(tr.conflict(current.revision, current.updatedBy));
        this.name = 'ConflictError';
    }
}

/** A shared slide someone else saved in between – from which playlist, by whom, when. */
export interface SlideConflictInfo {
    /** The name of the stored version. */
    slide: { id: string; name: string };
    /** The other playlist that saved it, when that can be told; null otherwise. */
    playlist: string | null;
    updatedBy?: string;
    updatedAt?: string;
}

/** Not a {@link ConflictError}: it is about one slide that several playlists show, not the playlist itself. */
export class SlideConflictError extends Error {
    constructor(readonly current: SlideConflictInfo) {
        super(tr.slideConflict(current.slide.name, current.playlist, current.updatedBy));
        this.name = 'SlideConflictError';
    }
}

/**
 * A publish that broke off while writing: the slides named carry `writtenAt` now. Whether the write that failed arrived is
 * unknown – handing `writtenAt` to the next try as `attemptAt` keeps it from taking its own playlist for someone else's.
 */
export class PartialPublishError extends Error {
    constructor(
        readonly slideIds: string[],
        readonly writtenAt: string,
        cause: unknown,
    ) {
        super(slideIds.length ? tr.partlyPublished(errorMessage(cause)) : errorMessage(cause), { cause });
        this.name = 'PartialPublishError';
    }
}

export class PlaylistNotFoundError extends Error {
    constructor(readonly id: string) {
        super(tr.playlistNotFound);
        this.name = 'PlaylistNotFoundError';
    }
}

/** A playlist that still runs somewhere is not deleted – a screen would lose its content. */
export class PlaylistInUseError extends Error {
    constructor(readonly screens: string[]) {
        super(tr.playlistInUse(screens));
        this.name = 'PlaylistInUseError';
    }
}

/** A playlist embedded in another is not deleted (Plan.md 120) – the other would lose those slides. */
export class PlaylistEmbeddedError extends Error {
    constructor(readonly playlistNames: string[]) {
        super(tr.playlistEmbedded(playlistNames));
        this.name = 'PlaylistEmbeddedError';
    }
}

/** A template that still sits on a slide is not deleted – the slide would lose its blocks. */
export class TemplateInUseError extends Error {
    constructor(readonly playlistNames: string[]) {
        super(tr.templateInUse(playlistNames));
        this.name = 'TemplateInUseError';
    }
}

/** A place a template is used: the slides of a playlist, published or as drafts. */
export interface TemplateUse {
    playlist: { id: string; name: string };
    slideIds: string[];
    draft: boolean;
}

/** A screen as the playlist pages name it. */
export interface ScreenRef {
    id: string;
    slug: string;
    name: string;
}

export type StagedPlaylist = PlaylistDoc & { stage: { width: number; height: number }; revision: number };

/**
 * A place a medium is needed: a slide of a playlist, and the screens that run the playlist. `draft` marks a slide nobody
 * has published yet; for a template (`template`), playlist and slide both name it.
 */
export interface MediaUse {
    playlist: { id: string; name: string };
    slide: { id: string; name: string };
    draft?: true;
    template?: true;
    /** Empty for a playlist no screen shows – the image is still in use there. */
    screens: ScreenRef[];
}

/** A place a custom font is used (Plan.md 103): the blocks of one slide, or the banner of the playlist (`slide` null). */
export interface FontUse {
    playlist: { id: string; name: string };
    slide: { id: string; name: string } | null;
    /** How many blocks of the slide use it; 1 for the banner. */
    blocks: number;
}

/** A playlist as the playlists page shows it (Plan.md, Nächste Schritte 19). */
export interface PlaylistOverview {
    playlist: StagedPlaylist;
    firstSlide: SlideDoc | null;
    slideCount: number;
    media: MediaDoc[];
    /** Screens whose schedule shows it, as default or through a rule. Its band runs there – the notices count these. */
    screens: ScreenRef[];
    /** Screens that show it only through a presentation embedding it (Plan.md 120): its slides run there, its band does not. Missing = none. */
    embeddedScreens?: ScreenRef[];
    /** The presentations that embed it (Plan.md 120), by name; missing = none. */
    embeddedIn?: { id: string; name: string }[];
    /**
     * The last save that changed what it shows: its own or, later, that of one
     * of its slides through another playlist (Plan.md 49). Null before any.
     */
    editedAt: string | null;
    /** Who saved then – for a linked slide saved elsewhere since, who saved it there; null for documents without a name. */
    editedBy: string | null;
}

export interface LoadedPlaylist extends PlaylistBundle {
    playlist: StagedPlaylist;
    media: MediaDoc[];
    screens: ScreenRef[];
    /** By slide id of this playlist: the other playlists that show it too; only slides with at least one. */
    sharedWith: Record<string, { id: string; name: string }[]>;
    /** The slides of `extraSlideIds` that the published playlist does not list but the store still has. */
    extraSlides: SlideDoc[];
    /** The presentations embedded in this one (and those asked for with `extraEmbedIds`) with their slides in order (Plan.md 120). */
    embedded: { playlist: StagedPlaylist; slides: SlideDoc[] }[];
    /** The presentations that embed this one, by name. */
    embeddedIn: { id: string; name: string }[];
    issues: ReadIssue[];
}

/** What the designers last saved, by revision – the player's quick check (Plan.md, Nächste Schritte 26). */
export interface ContentRevisions {
    /** Revision of the screen's schedule document; null while it has none. */
    schedule: number | null;
    /** Revision of every playlist, by id; 0 for playlists from before schema 1.4. */
    playlists: Record<string, number>;
    /** Revision of the theme (schema 1.9); null while there is none. Missing from older designers' data. */
    theme?: number | null;
    /** Revision of every template of the category (schema 1.41), by id. Missing from older designers' data. */
    templates?: Record<string, number>;
    /**
     * `updatedAt` of the immediate alert (schema 1.79) if it is meant for this screen, else null. Not its revision: that
     * starts at 1 again after the alert was ended. Missing from older designers' data.
     */
    alert?: string | null;
}

export interface LoadedScreen extends ScreenBundle {
    /**
     * The designers' part (schema 1.2), already applied to `screen`; null
     * while nobody saved content since the update. Its revision is what the
     * editor saves against.
     */
    schedule: ScheduleDoc | null;
    /** Media referenced by the slides, for the player to resolve image blocks. */
    media: MediaDoc[];
    /** The look of all screens (schema 1.9); null while nobody set one – then the defaults apply. */
    theme?: ThemeDoc | null;
    /**
     * The templates the slides use (schema 1.41, Plan.md 87) – the slides are already expanded, this is for the
     * player's quick check. An offline copy of an older player lacks it.
     */
    templates?: TemplateDoc[];
    /**
     * The immediate alert (schema 1.79, Plan.md 160), only where this screen is among the chosen ones; its time may be over.
     * Missing = none; an offline copy of an older player lacks it.
     */
    alert?: AlertDoc | null;
    /**
     * The screens and presentations the musicians may override (Plan.md 125 B); missing = nothing released; an offline copy of an older
     * player lacks them. Set only where this screen is released.
     */
    rehearsalScreenIds?: string[];
    rehearsalPlaylistIds?: string[];
    /** The screens released for the click steering (Plan.md 124 C); missing = none. Set only where this screen is released; an offline copy of an older player lacks it. */
    clickScreenIds?: string[];
    /**
     * The services an administrator allows on screens (schema 1.20, Plan.md 58); empty without settings.
     * An offline copy of an older player lacks it – read it with `?? []`.
     */
    allowedServiceIds: number[];
    /** The resource types that count as rooms (schema 1.35, Plan.md 86); missing = the type "Raum". */
    roomTypeIds?: number[];
    /** The non-public calendars an administrator released for screens (schema 1.40, Plan.md 85 b); missing = none. */
    screenCalendarIds?: number[];
    /** The group "Infoscreen-People" the `people` block reads (schema 1.51, Plan.md 112); missing = none set up. */
    peopleGroupId?: number;
    /** The device accounts to leave out of the people cards (schema 1.52); missing = none. */
    peopleDeviceIds?: number[];
    /** The groups an administrator released for the block "Personen" (schema 1.53); missing = none. */
    peopleGroupIds?: number[];
    /** The person fields an administrator released for the block "Personen" (schema 1.54); missing = none. */
    personFieldKeys?: string[];
    issues: ReadIssue[];
}

/** A screen as the start page shows it (Plan.md, Nächste Schritte 10). */
export interface ScreenOverview {
    screen: ScreenDoc;
    /** The first enabled slide of the default playlist; null for a screen without slides. */
    firstSlide: SlideDoc | null;
    slideCount: number;
    /** Media the first slide shows. */
    media: MediaDoc[];
    /** Name of the default playlist. */
    playlistName: string | null;
    /**
     * Every playlist the screen may show – the default and those of its rules
     * – by id, so the tile can show the one that runs now (Plan.md 17).
     */
    playlists: Record<string, ScreenPlaylist>;
    /**
     * The rehearsal presentations the settings release, only for a screen released for rehearsals (Plan.md 125 D); they are in
     * `playlists` too, so the tile can show an override. Missing = the screen is not released.
     */
    rehearsalPlaylistIds?: string[];
}

/** A screen an immediate alert can go to (Plan.md 160), with what of the musicians' it may show. */
export interface AlertTarget {
    screen: ScreenDoc;
    agenda: boolean;
    songsheet: boolean;
}

/** A playlist of a screen, as its tile shows it. */
export interface ScreenPlaylist {
    id: string;
    name: string;
    /** The first enabled slide; null for a playlist without slides. */
    firstSlide: SlideDoc | null;
    slideCount: number;
    /** Latest `updatedAt` of the playlist and its slides (Plan.md 111); null without any. */
    editedAt: string | null;
}

interface Stored<T> {
    valueId: number;
    doc: T;
}

export interface SaveOptions {
    /** Revision the editor started from; `null` creates a new screen. */
    expectedRevision: number | null;
    updatedBy: string;
    now?: Date;
    /** {@link ScreenRepository.savePlaylist} only: the slides to write; without it all of them are. */
    changedSlideIds?: readonly string[];
    /** {@link ScreenRepository.savePlaylist} only: `writtenAt` of the try that broke off before this one. */
    attemptAt?: string;
    /** {@link ScreenRepository.saveAlert} only: the stored one's time is over – for the changelog this is a new one. */
    replacesExpired?: boolean;
    /**
     * {@link ScreenRepository.saveAlert} only: `updatedAt` of the one the editor started from. The revision starts again at 1
     * once an alert was ended, so it alone would take someone else's new one for the own.
     */
    expectedUpdatedAt?: string;
}

export class ScreenRepository {
    private categoryIds: Promise<Record<CategoryKey, number>> | null = null;
    /** The `status` category, once found; a missing one is looked for again – it may appear later. */
    private statusId: number | null = null;
    private controlId: number | null = null;
    /** Value ids of the signs of life by slug, to spare the read. */
    private readonly heartbeatValueIds = new Map<string, number>();
    /** The value of the position of each screen (by `ScreenDoc.id`), once known – so that a write is one request. */
    private readonly positionValueIds = new Map<string, number>();
    /** The drafts of playlists and slides (Plan.md 79, Paket E). */
    private readonly kv: GuardedKv;
    readonly drafts: DraftStore;
    /** The changelog (Plan.md 100): written after a save has succeeded, never part of it. */
    readonly changelog: ChangelogStore;
    /** Who is working, for the changelog: the name as in `updatedBy`, and the person. Set where the repository is made. */
    actor: (() => Promise<{ by: string; personId?: number } | null>) | null = null;
    private readonly logging = new Set<Promise<void>>();
    private readonly controlWrites = createQueue();
    /** The latest write per value of `steuerung`. */
    private readonly controlTurns = new Map<string, number>();
    /** The settings `loadScreen` used last – what a player falls back to while they cannot be read. */
    private lastSettings: SettingsDoc | null = null;

    /**
     * `mediaOrigins`: the origins media addresses may point to – the instance's own (`withOwnAddresses`).
     * Without them every address passes: development and tests, where the instance sits behind a proxy.
     */
    constructor(
        kv: KvBackend,
        private readonly mediaOrigins: readonly string[] = [],
    ) {
        this.kv = new GuardedKv(kv);
        this.drafts = new DraftStore(this.kv);
        this.changelog = new ChangelogStore(this.kv);
    }

    /**
     * Writes a line of the changelog without making the caller wait; a failure here never reaches the save it
     * follows. `by` overrides the name of the actor, as the caller knows it from `updatedBy`.
     */
    private log(entry: Omit<ChangeEntry, 'by' | 'personId'> & { by?: string }): void {
        const task = (async () => {
            try {
                const actor = await this.actor?.();
                await this.changelog.record({
                    ...entry,
                    by: entry.by || actor?.by || '',
                    ...(actor?.personId === undefined ? {} : { personId: actor.personId }),
                });
            } catch (error) {
                console.warn('Die Änderung konnte nicht protokolliert werden:', error);
            }
        })();
        this.logging.add(task);
        void task.finally(() => this.logging.delete(task));
    }

    /** Resolves when every changelog line started so far is written or has failed. For tests. */
    async changelogSettled(): Promise<void> {
        while (this.logging.size) await Promise.all([...this.logging]);
    }

    private readonly readOwnMedia = (raw: unknown): MediaDoc => {
        const doc = readMedia(raw);
        return this.mediaOrigins.length ? withOwnAddresses(doc, this.mediaOrigins) : doc;
    };

    /** Creates missing categories on first use, like the setup assistant of ct-pass-store. */
    ensureCategories(): Promise<Record<CategoryKey, number>> {
        this.categoryIds ??= this.createMissingCategories().catch((error: unknown) => {
            this.categoryIds = null;
            throw error;
        });
        return this.categoryIds;
    }

    /**
     * The categories this person can see, without creating any. A missing one
     * either does not exist yet or is hidden by missing rights (G20).
     */
    async visibleCategories(): Promise<Partial<Record<CategoryKey, number>>> {
        const existing = await this.kv.listCategories();
        const result: Partial<Record<CategoryKey, number>> = {};
        for (const key of Object.keys(CATEGORIES) as CategoryKey[]) {
            const found = existing.find((c) => c.shorty === key);
            if (found) result[key] = found.id;
        }
        return result;
    }

    /** The id of the `status` category, or null while this person cannot see one. Creates nothing. */
    async statusCategoryId(): Promise<number | null> {
        if (this.statusId !== null) return this.statusId;
        const found = (await this.kv.listCategories()).find((c) => c.shorty === STATUS_CATEGORY.shorty);
        this.statusId = found?.id ?? null;
        return this.statusId;
    }

    /**
     * Like {@link statusCategoryId}, but creates the category when it is missing. Meant for an administrator;
     * without the right to create categories it gives null instead of failing.
     */
    async ensureStatusCategory(): Promise<number | null> {
        try {
            const existing = await this.statusCategoryId();
            if (existing !== null) return existing;
            this.statusId = (await this.kv.createCategory({ ...STATUS_CATEGORY })).id;
            return this.statusId;
        } catch (error) {
            console.warn('Die Kategorie „Status" konnte nicht angelegt werden:', error);
            return null;
        }
    }

    /** The id of the `steuerung` category (Plan.md 121 E), or null while this person cannot see one. Creates nothing. */
    async controlCategoryId(): Promise<number | null> {
        if (this.controlId !== null) return this.controlId;
        const found = (await this.kv.listCategories()).find((c) => c.shorty === CONTROL_CATEGORY.shorty);
        this.controlId = found?.id ?? null;
        return this.controlId;
    }

    /** Like {@link controlCategoryId}, but creates the category when it is missing. Meant for an administrator; failing gives null. */
    async ensureControlCategory(): Promise<number | null> {
        try {
            const existing = await this.controlCategoryId();
            if (existing !== null) return existing;
            this.controlId = (await this.kv.createCategory({ ...CONTROL_CATEGORY })).id;
            return this.controlId;
        } catch (error) {
            console.warn('Die Kategorie „Steuerung" konnte nicht angelegt werden:', error);
            return null;
        }
    }

    /** The latest choice of the musicians per event; `{}` where the category is missing or this person may not read it (`403`). */
    async readControls(): Promise<Record<number, ControlDoc>> {
        try {
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) return {};
            return controlsByEvent(await this.kv.listValues(categoryId));
        } catch (error) {
            if (httpStatus(error) === 403) return {};
            throw error;
        }
    }

    /**
     * Writes one value of `steuerung`, one after the other (Plan.md 161): every write reads the list and changes the same value, so of two
     * quick taps the slower one would win. One that is overtaken while it waits is left out – its successor holds everything it says.
     */
    private async writeControlValue(
        key: string,
        text: string,
        planWrite: (values: readonly { id: number; value: string }[]) => { updateId: number | null; removeIds: number[] },
        cleanupFailed: string,
    ): Promise<void> {
        const turn = (this.controlTurns.get(key) ?? 0) + 1;
        this.controlTurns.set(key, turn);
        await this.controlWrites(async () => {
            if (this.controlTurns.get(key) !== turn) return;
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) throw new Error(tr.controlUnavailable);
            const plan = planWrite(await this.kv.listValues(categoryId));
            if (plan.updateId !== null) await this.kv.updateValue(categoryId, plan.updateId, text);
            else await this.kv.createValue(categoryId, text);
            for (const id of plan.removeIds) {
                try {
                    await this.kv.deleteValue(categoryId, id);
                } catch (error) {
                    console.warn(cleanupFailed, error);
                }
            }
        });
    }

    /**
     * Writes the choice of a musician (Plan.md 121 E): changes the value of the event or creates it, then cleans up (old choices
     * of other events, doubles). Throws where the category is missing; a failed cleanup is only logged.
     */
    async writeControl(doc: ControlDoc): Promise<void> {
        await this.writeControlValue(`control ${doc.eventId}`, JSON.stringify(doc), (values) => planControlWrite(values, doc, Date.now()), 'Eine alte Wahl der Steuerung konnte nicht entfernt werden:');
    }

    /** The latest override of a screen by the musicians (Plan.md 125 B); `null` where there is none, the category is missing or unreadable (`403`). */
    async readOverride(screenId: string): Promise<OverrideDoc | null> {
        try {
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) return null;
            return latestOverride(await this.kv.listValues(categoryId), screenId);
        } catch (error) {
            if (httpStatus(error) === 403) return null;
            throw error;
        }
    }

    /**
     * The catalog and the latest override per screen (Plan.md 125 C), from one request; both empty where the category is missing or
     * unreadable (`403`).
     */
    async readRehearsalScreens(): Promise<{ catalog: RehearsalCatalogDoc | null; overrides: Record<string, OverrideDoc> }> {
        try {
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) return { catalog: null, overrides: {} };
            const values = await this.kv.listValues(categoryId);
            return { catalog: latestRehearsalCatalog(values), overrides: overridesByScreen(values) };
        } catch (error) {
            if (httpStatus(error) === 403) return { catalog: null, overrides: {} };
            throw error;
        }
    }

    /**
     * Writes the override of a screen: changes the latest value of that screen or creates it, doubles and old overrides of other screens
     * go. Every other value of `steuerung` stays. Throws where the category is missing; a failed cleanup is only logged.
     */
    async writeOverride(doc: OverrideDoc): Promise<void> {
        await this.writeControlValue(`override ${doc.screenId}`, JSON.stringify(doc), (values) => planOverrideWrite(values, doc.screenId, Date.now()), 'Ein altes Überschreiben konnte nicht entfernt werden:');
    }

    /** The click value of a screen (Plan.md 124 C); `null` where there is none, the category is missing or unreadable (`403`). */
    async readClick(screenId: string): Promise<ClickDoc | null> {
        try {
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) return null;
            return latestClick(await this.kv.listValues(categoryId), screenId);
        } catch (error) {
            if (httpStatus(error) === 403) return null;
            throw error;
        }
    }

    /**
     * Writes the click value of a screen: changes the latest value of that screen or creates it, doubles go. Every other value of
     * `steuerung` stays. Throws where the category is missing; a failed cleanup is only logged.
     */
    async writeClick(doc: ClickDoc): Promise<void> {
        await this.writeControlValue(`click ${doc.screenId}`, JSON.stringify(doc), (values) => planClickWrite(values, doc.screenId), 'Ein doppelter Klickwert konnte nicht entfernt werden:');
    }

    /** The latest rehearsal choice of the musicians (Plan.md 121, "Proben"); `null` where there is none, the category is missing or unreadable (`403`). */
    async readRehearsal(): Promise<RehearsalDoc | null> {
        try {
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) return null;
            return latestRehearsal(await this.kv.listValues(categoryId));
        } catch (error) {
            if (httpStatus(error) === 403) return null;
            throw error;
        }
    }

    /**
     * Writes the rehearsal choice: changes the latest rehearsal value or creates it, doubles go. The choices per event stay. Throws where
     * the category is missing; a failed cleanup is only logged.
     */
    async writeRehearsal(doc: RehearsalDoc): Promise<void> {
        await this.writeControlValue('rehearsal', JSON.stringify(doc), (values) => planRehearsalWrite(values, Date.now()), 'Eine alte Probenwahl konnte nicht entfernt werden:');
    }

    /** The list of the released screens and rehearsal presentations (Plan.md 125 A); `null` where there is none, the category is missing or unreadable (`403`). */
    async readRehearsalCatalog(): Promise<RehearsalCatalogDoc | null> {
        try {
            const categoryId = await this.controlCategoryId();
            if (categoryId === null) return null;
            return latestRehearsalCatalog(await this.kv.listValues(categoryId));
        } catch (error) {
            if (httpStatus(error) === 403) return null;
            throw error;
        }
    }

    /**
     * Writes the list for the musicians (Plan.md 125 A): changes the latest catalog value or creates it, doubles go. Every other value of
     * `steuerung` stays. Throws where the category is missing or the value would be too large; a failed cleanup is only logged.
     */
    async writeRehearsalCatalog(doc: RehearsalCatalogDoc): Promise<void> {
        const text = JSON.stringify(doc);
        if (text.length > MAX_VALUE_LENGTH) throw new ValueTooLargeError('rehearsalCatalog', text.length);
        await this.writeControlValue('catalog', text, planRehearsalCatalogWrite, 'Eine alte Probenliste konnte nicht entfernt werden:');
    }

    /** The presentations with a song sheet of the source "Probe" in one of their slides (Plan.md 125 A), by name. */
    async listRehearsalPlaylists(): Promise<{ id: string; name: string }[]> {
        return (await this.listPlaylistsBySheet()).withSheet;
    }

    /** Every presentation and, of them, those with a song sheet of the source "Probe" – by name (Plan.md 125 A, 135 D: the page warns about a release that lost its sheet). */
    async listPlaylistsBySheet(): Promise<{ all: { id: string; name: string }[]; withSheet: { id: string; name: string }[] }> {
        const [{ playlists }, slides] = await Promise.all([this.readPlaylistCategory(), this.readShownSlides()]);
        const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, LOCALE);
        const docs = playlists.map((p) => p.doc);
        return {
            all: docs.map((p) => ({ id: p.id, name: p.name })).sort(byName),
            withSheet: rehearsalPlaylists(docs, slides)
                .map((p) => ({ id: p.id, name: p.name }))
                .sort(byName),
        };
    }

    /**
     * Writes the sign of life of a screen: changes its value, or creates it when there is none yet.
     * Does nothing without the category. Errors are the caller's – the player swallows them.
     */
    async writeHeartbeat(doc: HeartbeatDoc): Promise<void> {
        const categoryId = await this.statusCategoryId();
        if (categoryId === null) return;
        const text = JSON.stringify(doc);
        const known = this.heartbeatValueIds.get(doc.screen);
        if (known !== undefined) {
            try {
                await this.kv.updateValue(categoryId, known, text);
                return;
            } catch (error) {
                // How ChurchTools answers for a deleted value is unmeasured beyond 404: look it up afresh next time.
                this.heartbeatValueIds.delete(doc.screen);
                if (httpStatus(error) !== 404) throw error;
            }
        }
        const current = (await this.readHeartbeats(categoryId)).get(doc.screen);
        if (current) {
            this.heartbeatValueIds.set(doc.screen, current.valueId);
            await this.kv.updateValue(categoryId, current.valueId, text);
            return;
        }
        this.heartbeatValueIds.set(doc.screen, (await this.kv.createValue(categoryId, text)).id);
    }

    /**
     * The latest sign of life per screen slug; null when this person cannot see the category –
     * the start page then shows nothing instead of a wrong "never".
     */
    async listHeartbeats(): Promise<Map<string, HeartbeatDoc> | null> {
        const categoryId = await this.statusCategoryId();
        if (categoryId === null) return null;
        const latest = await this.readHeartbeats(categoryId);
        return new Map([...latest].map(([slug, { doc }]) => [slug, doc]));
    }

    /**
     * Writes where a screen stands (Plan.md 124 C): changes its value, or creates it when there is none yet. Does nothing without the
     * category. Errors are the caller's – the player swallows them.
     */
    async writePosition(doc: PositionDoc): Promise<void> {
        const categoryId = await this.statusCategoryId();
        if (categoryId === null) return;
        const text = JSON.stringify(fitPositionSlides(doc));
        const known = this.positionValueIds.get(doc.screenId);
        if (known !== undefined) {
            try {
                await this.kv.updateValue(categoryId, known, text);
                return;
            } catch (error) {
                this.positionValueIds.delete(doc.screenId);
                if (httpStatus(error) !== 404) throw error;
            }
        }
        const current = (await this.readPositions(categoryId)).get(doc.screenId);
        if (current) {
            this.positionValueIds.set(doc.screenId, current.valueId);
            await this.kv.updateValue(categoryId, current.valueId, text);
            return;
        }
        this.positionValueIds.set(doc.screenId, (await this.kv.createValue(categoryId, text)).id);
    }

    /** Where a screen stands (Plan.md 124 C); `null` where there is no value or this person cannot see the category (`403`). */
    async readPosition(screenId: string): Promise<PositionDoc | null> {
        try {
            const categoryId = await this.statusCategoryId();
            if (categoryId === null) return null;
            return (await this.readPositions(categoryId)).get(screenId)?.doc ?? null;
        } catch (error) {
            if (httpStatus(error) === 403) return null;
            throw error;
        }
    }

    /** By screen id, the value with the latest `at`; values that are no position are skipped. */
    private async readPositions(categoryId: number): Promise<Map<string, { valueId: number; doc: PositionDoc }>> {
        const latest = new Map<string, { valueId: number; doc: PositionDoc }>();
        for (const value of await this.kv.listValues(categoryId)) {
            const doc = readPosition(value.value);
            if (!doc) continue;
            const before = latest.get(doc.screenId);
            if (!before || Date.parse(doc.at) > Date.parse(before.doc.at)) latest.set(doc.screenId, { valueId: value.id, doc });
        }
        return latest;
    }

    /** By slug, the value with the latest `at`; values that are not signs of life are skipped. */
    private async readHeartbeats(categoryId: number): Promise<Map<string, { valueId: number; doc: HeartbeatDoc }>> {
        const latest = new Map<string, { valueId: number; doc: HeartbeatDoc }>();
        for (const value of await this.kv.listValues(categoryId)) {
            let doc: HeartbeatDoc | null;
            try {
                doc = readHeartbeat(JSON.parse(value.value));
            } catch {
                continue;
            }
            if (!doc) continue;
            const before = latest.get(doc.screen);
            // An unreadable time loses against any readable one.
            const newer = !before || (heartbeatTime(doc) || -Infinity) > (heartbeatTime(before.doc) || -Infinity);
            if (newer) latest.set(doc.screen, { valueId: value.id, doc });
        }
        return latest;
    }

    /** The screens as they run – with their schedules applied – sorted by name. */
    async listScreens(): Promise<ScreenDoc[]> {
        const { screens } = await this.readRunningScreens();
        return screens.map((s) => s.doc).sort((a, b) => a.name.localeCompare(b.name, LOCALE));
    }

    /**
     * Every screen with what the start page shows of it: the first slide the
     * TV would show and how many there are. Reads each category once, however
     * many screens there are – `loadScreen` per screen would read them all again.
     * `shows`: whether a screen shows a slide now – the caller knows the time and its zone (Plan.md 149 D1).
     */
    async listScreenOverviews(shows: (slide: SlideDoc) => boolean = (s) => s.enabled): Promise<ScreenOverview[]> {
        const running = await this.readRunningScreens();
        const screens = running.screens.map((s) => s.doc).sort((a, b) => a.name.localeCompare(b.name, LOCALE));
        if (!screens.length) return [];
        const all = running.playlists.map((p) => p.doc);
        const playlists = new Map(all.map((p) => [p.id, p]));
        const [slidesRead, settings] = await Promise.all([this.readSlides(), this.loadSettings().catch(() => null)]);
        const slides = new Map(slidesRead.docs.map((s) => [s.doc.id, s.doc]));

        // Only a presentation with a rehearsal sheet counts as released, the same rule as in `loadScreen` (Plan.md 135 B).
        const templateById = new Map(running.templates.map((t) => [t.doc.id, t.doc]));
        const withSheet = new Set(rehearsalPlaylists(all, slidesRead.docs.map((s) => expandTemplates(s.doc, templateById))).map((p) => p.id));

        const overviews = screens.map((screen) => {
            const own: Record<string, ScreenPlaylist> = {};
            // A released screen may show the released rehearsal presentations (Plan.md 125 D); stale ids are skipped, as in `loadScreen`.
            const released = settings?.rehearsalScreenIds?.includes(screen.id)
                ? (settings.rehearsalPlaylistIds ?? []).filter((id) => playlists.has(id) && withSheet.has(id))
                : undefined;
            for (const id of new Set([...playlistIdsOf(screen), ...(released ?? [])])) {
                const playlist = playlists.get(id);
                if (!playlist) continue;
                const shown = shownSlideIds(playlist, all).map((s) => slides.get(s)).filter((s): s is SlideDoc => s !== undefined);
                own[id] = {
                    id,
                    name: withPlaylistDefaults(playlist, screens).name,
                    firstSlide: shown.find(shows) ?? shown[0] ?? null,
                    slideCount: shown.length,
                    editedAt: shownStand(playlist, all, shown),
                };
            }
            const standard = own[screen.defaultPlaylistId];
            return {
                screen,
                firstSlide: standard?.firstSlide ?? null,
                slideCount: standard?.slideCount ?? 0,
                media: [] as MediaDoc[],
                playlistName: standard?.name ?? null,
                playlists: own,
                ...(released ? { rehearsalPlaylistIds: released } : {}),
            };
        });

        const shownSlides = (o: ScreenOverview) => Object.values(o.playlists).flatMap((p) => (p.firstSlide ? [p.firstSlide] : []));
        const mediaIds = new Set(overviews.flatMap((o) => shownSlides(o).flatMap(referencedMedia)));
        if (mediaIds.size) {
            const media = (await this.readAll('media', this.readOwnMedia)).docs.map((m) => m.doc);
            for (const o of overviews) {
                const ids = new Set(shownSlides(o).flatMap(referencedMedia));
                o.media = media.filter((m) => ids.has(m.id));
            }
        }
        return overviews;
    }

    async loadScreen(slug: string): Promise<LoadedScreen> {
        const running = await this.readRunningScreens();
        const found = running.screens.find((s) => s.doc.slug === slug);
        if (!found) throw new ScreenNotFoundError(slug);
        const { doc: screen, schedule } = found;
        const issues = [...running.issues];

        const slidesRead = await this.readSlides();
        issues.push(...slidesRead.issues);

        // Settings that cannot be read allow no service: the strict side. The rooms then follow the type "Raum". A mere
        // hiccup of the network is no such case: a screen that knew its releases a moment ago keeps them (not without the right to read).
        const settings = await this.loadSettings().catch((error: unknown) => ([401, 403].includes(httpStatus(error) ?? 0) ? null : this.lastSettings));
        this.lastSettings = settings;
        const released = !!settings?.rehearsalScreenIds?.includes(screen.id);
        const clickReleased = !!settings?.clickScreenIds?.includes(screen.id);

        const playlistIds = playlistIdsOf(screen);
        const byId = new Map(running.playlists.map((p) => [p.doc.id, p.doc]));
        const playlists = playlistIds.map((id) => byId.get(id)).filter((p): p is PlaylistDoc => !!p);
        for (const id of playlistIds) {
            if (!byId.has(id)) issues.push({ documentId: id, message: tr.playlistMissing });
        }
        // The released rehearsal presentations come along; stale ids in the settings are skipped without an issue.
        const rehearsalPlaylistIds: string[] = [];
        if (released) {
            for (const id of settings?.rehearsalPlaylistIds ?? []) {
                const playlist = byId.get(id);
                if (!playlist) continue;
                rehearsalPlaylistIds.push(id);
                if (!playlists.some((p) => p.id === id)) playlists.push(playlist);
            }
        }
        // The presentations embedded in those (Plan.md 120) come along with their slides and media, also for the offline store.
        for (const id of embeddedPlaylistIds(playlists)) {
            const playlist = byId.get(id);
            if (playlist) playlists.push(playlist);
            else issues.push({ documentId: id, message: tr.playlistMissing });
        }

        const slideIds = new Set(playlists.flatMap((p) => p.slideIds));
        const shown = slidesRead.docs.map((s) => s.doc).filter((s) => slideIds.has(s.id));
        for (const id of slideIds) {
            if (!shown.some((s) => s.id === id)) issues.push({ documentId: id, message: tr.slideMissing });
        }

        // Expanded before the media are collected, so that the pictures of a template come along (Plan.md 87).
        const templateById = new Map(running.templates.map((t) => [t.doc.id, t.doc]));
        const usedTemplateIds = new Set(shown.flatMap(templateIdsOf));
        for (const id of usedTemplateIds) {
            if (!templateById.has(id)) issues.push({ documentId: id, message: tr.templateMissing });
        }
        const slides = shown.map((s) => expandTemplates(s, templateById));
        const templates = [...usedTemplateIds].map((id) => templateById.get(id)).filter((t): t is TemplateDoc => !!t);

        const mediaIds = new Set(slides.flatMap(referencedMedia));
        const mediaRead = mediaIds.size ? await this.readAll('media', this.readOwnMedia) : { docs: [], issues: [] };
        issues.push(...mediaRead.issues);
        const media = mediaRead.docs.map((m) => m.doc).filter((m) => mediaIds.has(m.id));
        for (const id of mediaIds) {
            if (!media.some((m) => m.id === id)) issues.push({ documentId: id, message: tr.mediaMissing });
        }

        // The player follows an override only to a presentation that has a rehearsal sheet: one that was released and lost it (or was
        // renamed) would show the musicians "Probe" while the screen stays on its schedule (Plan.md 135, finding 2). Embedded ones count.
        const withSheet = new Set(rehearsalPlaylists(playlists, slides).map((p) => p.id));
        const rehearsalSheetIds = rehearsalPlaylistIds.filter((id) => withSheet.has(id));
        const allowedServiceIds = settings?.allowedServiceIds ?? [];
        const roomTypeIds = settings?.roomTypeIds;
        return { screen, schedule, playlists, slides, media, theme: running.theme?.doc ?? null, templates, alert: alertFor(running.alerts[0]?.doc, screen.id), allowedServiceIds, roomTypeIds, screenCalendarIds: settings?.screenCalendarIds, peopleGroupId: settings?.peopleGroupId, peopleDeviceIds: settings?.peopleDeviceIds, peopleGroupIds: settings?.peopleGroupIds, personFieldKeys: settings?.personFields ?? settings?.personFieldKeys, ...(released ? { rehearsalScreenIds: settings!.rehearsalScreenIds, rehearsalPlaylistIds: rehearsalSheetIds } : {}), ...(clickReleased ? { clickScreenIds: settings!.clickScreenIds } : {}), issues };
    }

    /**
     * Creates a screen – or rewrites it whole – with its playlists and slides
     * and returns the stored index document with its new revision. Everything
     * is validated and size-checked before the first write. The index belongs
     * to the administrators (Plan.md, F): designers save through
     * {@link savePlaylist} and {@link saveSchedule}.
     */
    async saveScreen(bundle: ScreenBundle, options: SaveOptions): Promise<ScreenDoc> {
        const now = (options.now ?? new Date()).toISOString();
        const stamp = <T extends AnyDoc>(doc: T): T => ({ ...doc, updatedAt: now });
        const slides = bundle.slides.map(stamp);
        const playlists = bundle.playlists.map(stamp);
        const nextRevision = (options.expectedRevision ?? 0) + 1;
        const screen: ScreenDoc = { ...stamp(bundle.screen), revision: nextRevision, updatedBy: options.updatedBy };

        this.checkReferences(screen, playlists, slides);
        const serialized = {
            slides: slides.map((doc) => ({ doc, text: serialize(doc) })),
            playlists: playlists.map((doc) => ({ doc, text: serialize(doc) })),
            screen: serialize(screen),
        };

        const ids = await this.ensureCategories();
        const { docs: screens } = await this.readScreens();
        const existing = screens.find((s) => s.doc.id === screen.id);
        const slugOwner = screens.find((s) => s.doc.slug === screen.slug);
        if (slugOwner && slugOwner.doc.id !== screen.id) throw new SlugTakenError(screen.slug);
        if (existing ? existing.doc.revision !== options.expectedRevision : options.expectedRevision !== null) {
            if (existing) throw new ConflictError(existing.doc);
            throw new ScreenNotFoundError(screen.slug);
        }

        const storedSlides = await this.valueIdsById('slides');
        for (const { doc, text } of serialized.slides) {
            await this.upsert(ids.slides, storedSlides.get(doc.id), text);
        }
        const storedPlaylists = await this.valueIdsById('playlists');
        for (const { doc, text } of serialized.playlists) {
            await this.upsert(ids.playlists, storedPlaylists.get(doc.id), text);
        }
        // Last: until this write succeeds, the old index stays authoritative.
        await this.upsert(ids.screens, existing?.valueId, serialized.screen);
        this.log({
            area: 'screen',
            targetId: screen.id,
            targetName: screen.name,
            action: existing ? 'saved' : 'created',
            by: options.updatedBy,
            now: options.now,
        });
        return screen;
    }

    /**
     * The player's quick check (Plan.md, Nächste Schritte 26): one read of
     * the category `playlists` – where every designer save leaves a new
     * revision – instead of screens, playlists, slides and media. Only when
     * something changed does the player load the whole screen.
     */
    async contentRevisions(screenId: string): Promise<ContentRevisions> {
        const { playlists, schedules, theme, templates, alerts } = await this.readPlaylistCategory();
        return {
            alert: alertFor(alerts[0]?.doc, screenId)?.updatedAt ?? null,
            schedule: schedules.find((s) => s.doc.screenId === screenId)?.doc.revision ?? null,
            playlists: Object.fromEntries(playlists.map((p) => [p.doc.id, p.doc.revision ?? 0])),
            theme: theme ? (theme.doc.revision ?? 0) : null,
            templates: Object.fromEntries(templates.map((t) => [t.doc.id, t.doc.revision])),
        };
    }

    /** Every template (schema 1.41, Plan.md 87), sorted by name. */
    async listTemplates(): Promise<TemplateDoc[]> {
        const { templates } = await this.readPlaylistCategory();
        return templates.map((t) => t.doc).sort((a, b) => a.name.localeCompare(b.name, LOCALE));
    }

    /**
     * The designers' save of a template, against its revision like the theme: `expectedRevision` is null while
     * it is new.
     */
    async saveTemplate(
        template: Omit<TemplateDoc, 'schema' | 'kind' | 'revision' | 'updatedBy' | 'updatedAt'>,
        options: SaveOptions,
    ): Promise<TemplateDoc> {
        const { templates } = await this.readPlaylistCategory();
        const stored = templates.find((t) => t.doc.id === template.id);
        const current = stored ? stored.doc.revision : null;
        if (current !== options.expectedRevision) {
            throw new ConflictError({
                name: stored?.doc.name ?? template.name,
                revision: current ?? 0,
                updatedBy: stored?.doc.updatedBy,
                updatedAt: stored?.doc.updatedAt,
            });
        }
        const doc: TemplateDoc = {
            ...template,
            schema: { ...SCHEMA_VERSION },
            kind: 'template',
            revision: (current ?? 0) + 1,
            updatedBy: options.updatedBy,
            updatedAt: (options.now ?? new Date()).toISOString(),
        };
        const text = serialize(doc);
        const ids = await this.ensureCategories();
        await this.upsert(ids.playlists, stored?.valueId, text);
        this.log({
            area: 'template',
            targetId: doc.id,
            targetName: doc.name,
            action: stored ? 'saved' : 'created',
            by: options.updatedBy,
            now: options.now,
        });
        return doc;
    }

    /**
     * Where every template is used, by template id (Plan.md 87): the published playlists with their slides and the
     * slide drafts. Derived, never stored – one pass like {@link mediaUses}.
     */
    async templateUses(): Promise<Map<string, TemplateUse[]>> {
        const running = await this.readRunningScreens();
        const screens = running.screens.map((s) => s.doc);
        const slides = new Map((await this.readSlides()).docs.map((s) => [s.doc.id, s.doc]));
        const names = new Map(running.playlists.map(({ doc }) => [doc.id, withPlaylistDefaults(doc, screens).name]));
        const uses = new Map<string, TemplateUse[]>();
        const add = (templateId: string, playlist: { id: string; name: string }, slideId: string, draft: boolean) => {
            const list = uses.get(templateId) ?? [];
            const found = list.find((u) => u.playlist.id === playlist.id && u.draft === draft);
            if (found) found.slideIds.push(slideId);
            else list.push({ playlist, slideIds: [slideId], draft });
            uses.set(templateId, list);
        };
        for (const { doc } of running.playlists) {
            const playlist = { id: doc.id, name: names.get(doc.id)! };
            for (const slide of doc.slideIds.map((id) => slides.get(id))) {
                if (slide) templateIdsOf(slide).forEach((id) => add(id, playlist, slide.id, false));
            }
        }
        for (const { playlistId, slide } of await this.drafts.listSlides()) {
            const playlist = { id: playlistId, name: names.get(playlistId) ?? tr.newPlaylist };
            templateIdsOf(slide).forEach((id) => add(id, playlist, slide.id, true));
        }
        return uses;
    }

    /** Deletes a template nobody uses – no slide, no draft; otherwise {@link TemplateInUseError} names the playlists. */
    async deleteTemplate(id: string): Promise<void> {
        const used = (await this.templateUses()).get(id) ?? [];
        if (used.length) {
            const names = used.map((u) => (u.draft ? tr.draftSuffix(u.playlist.name) : u.playlist.name));
            throw new TemplateInUseError([...new Set(names)].sort((a, b) => a.localeCompare(b, LOCALE)));
        }
        const ids = await this.ensureCategories();
        const stored = (await this.readPlaylistCategory()).templates.find((t) => t.doc.id === id);
        if (stored) {
            await this.kv.deleteValue(ids.playlists, stored.valueId);
            this.log({ area: 'template', targetId: id, targetName: stored.doc.name, action: 'deleted' });
        }
    }

    /** The look of all screens; null while nobody set one (Plan.md, Nächste Schritte 27). */
    async loadTheme(): Promise<ThemeDoc | null> {
        return (await this.readPlaylistCategory()).theme?.doc ?? null;
    }

    /**
     * The designers' save of the look (Plan.md, 27), against its revision like
     * a playlist: two designers changing it at once notice each other.
     * `expectedRevision` is null while there is none yet.
     */
    async saveTheme(theme: Omit<ThemeDoc, 'id' | 'kind' | 'schema'>, options: SaveOptions): Promise<ThemeDoc> {
        const { theme: stored } = await this.readPlaylistCategory();
        const current = stored ? (stored.doc.revision ?? 0) : null;
        if (current !== options.expectedRevision) {
            throw new ConflictError({
                name: 'Design',
                revision: current ?? 0,
                updatedBy: stored?.doc.updatedBy,
                updatedAt: stored?.doc.updatedAt,
            });
        }
        const doc: ThemeDoc = {
            ...theme,
            schema: { ...SCHEMA_VERSION },
            kind: 'theme',
            id: THEME_ID,
            revision: (current ?? 0) + 1,
            updatedBy: options.updatedBy,
            updatedAt: (options.now ?? new Date()).toISOString(),
        };
        const text = serialize(doc);
        const ids = await this.ensureCategories();
        await this.upsert(ids.playlists, stored?.valueId, text);
        this.log({ area: 'theme', targetId: THEME_ID, targetName: tr.themeName, action: 'saved', by: options.updatedBy, now: options.now });
        return doc;
    }

    /** The stored immediate alert (schema 1.79, Plan.md 160), whether its time is over or not; null without one. */
    async loadAlert(): Promise<AlertDoc | null> {
        return (await this.readPlaylistCategory()).alerts[0]?.doc ?? null;
    }

    /**
     * Every screen by name, with whether it may show an "Ablauf" or a "Liedblatt" (Plan.md 160): in its standard
     * presentation, those of its rules, the embedded ones and – where released – the rehearsal presentations. Slides
     * switched off do not count.
     */
    async alertTargets(): Promise<AlertTarget[]> {
        const running = await this.readRunningScreens();
        const screens = running.screens.map((s) => s.doc).sort((a, b) => a.name.localeCompare(b.name, LOCALE));
        const [slidesRead, settings] = await Promise.all([this.readSlides(), this.loadSettings().catch(() => null)]);
        const all = running.playlists.map((p) => p.doc);
        const playlists = new Map(all.map((p) => [p.id, p]));
        const templateById = new Map(running.templates.map((t) => [t.doc.id, t.doc]));
        const slides = new Map(slidesRead.docs.map((s) => [s.doc.id, expandTemplates(s.doc, templateById)]));
        const withSheet = new Set(rehearsalPlaylists(all, [...slides.values()]).map((p) => p.id));
        return screens.map((screen) => {
            const rehearsal = settings?.rehearsalScreenIds?.includes(screen.id)
                ? (settings.rehearsalPlaylistIds ?? []).filter((id) => withSheet.has(id))
                : [];
            const types = new Set(
                [...playlistIdsOf(screen), ...rehearsal]
                    .flatMap((id) => {
                        const playlist = playlists.get(id);
                        return playlist ? shownSlideIds(playlist, all) : [];
                    })
                    .flatMap((id) => {
                        const slide = slides.get(id);
                        return slide?.enabled ? slide.blocks.map((b) => b.type) : [];
                    }),
            );
            return { screen, agenda: types.has('agenda'), songsheet: types.has('songsheet') };
        });
    }

    /**
     * Sends or changes the immediate alert (Plan.md 160), against its revision like the theme: `expectedRevision` is null
     * while there is none. One whose time is over is replaced against its revision like any other.
     */
    async saveAlert(
        alert: Omit<AlertDoc, 'schema' | 'kind' | 'id' | 'revision' | 'updatedBy' | 'updatedAt'>,
        options: SaveOptions,
    ): Promise<AlertDoc> {
        const stored = (await this.readPlaylistCategory()).alerts[0];
        const current = stored ? stored.doc.revision : null;
        if (current !== options.expectedRevision || (stored && isOtherAlert(stored.doc, options.expectedUpdatedAt))) {
            throw alertConflict(stored?.doc, alert.title);
        }
        const doc: AlertDoc = {
            ...alert,
            schema: { ...SCHEMA_VERSION },
            kind: 'alert',
            id: ALERT_ID,
            revision: (current ?? 0) + 1,
            updatedBy: options.updatedBy,
            updatedAt: (options.now ?? new Date()).toISOString(),
        };
        const text = serialize(doc);
        const ids = await this.ensureCategories();
        if (stored) await this.kv.updateValue(ids.playlists, stored.valueId, text);
        else await this.createAlert(ids.playlists, text, doc.title);
        this.log({
            area: 'alert',
            targetId: ALERT_ID,
            targetName: doc.title,
            action: stored && !options.replacesExpired ? 'saved' : 'created',
            by: options.updatedBy,
            now: options.now,
        });
        return doc;
    }

    /** Ends the immediate alert by deleting it; without one nothing happens. Doubles of a simultaneous first send go too. */
    async endAlert(options: Pick<SaveOptions, 'expectedUpdatedAt' | 'updatedBy' | 'now'> & { expectedRevision: number }): Promise<void> {
        const { alerts } = await this.readPlaylistCategory();
        const stored = alerts[0];
        if (!stored) return;
        if (stored.doc.revision !== options.expectedRevision || isOtherAlert(stored.doc, options.expectedUpdatedAt)) {
            throw alertConflict(stored.doc, stored.doc.title);
        }
        const ids = await this.ensureCategories();
        try {
            for (const { valueId } of alerts) await this.kv.deleteValue(ids.playlists, valueId);
        } catch (error) {
            // Someone else ended it at the same time: nothing is left to end, and they wrote the line of the changelog.
            if ((await this.readPlaylistCategory()).alerts.length) throw error;
            return;
        }
        this.log({ area: 'alert', targetId: ALERT_ID, targetName: stored.doc.title, action: 'deleted', by: options.updatedBy, now: options.now });
    }

    /**
     * The first send: two designers may both have found none. Reading again tells each where they stand – whose value is
     * not the one shown takes it back and gets a {@link ConflictError}, the one shown removes the other doubles.
     */
    private async createAlert(categoryId: number, text: string, title: string): Promise<void> {
        const own = (await this.kv.createValue(categoryId, text)).id;
        const { alerts } = await this.readPlaylistCategory();
        const shown = alerts[0];
        if (!shown) return;
        if (shown.valueId !== own) {
            await this.deleteAlertValue(categoryId, own);
            throw alertConflict(shown.doc, title);
        }
        for (const { valueId } of alerts.slice(1)) await this.deleteAlertValue(categoryId, valueId);
    }

    /** Deletes a double of the alert; that the other designer was quicker with it is no error. */
    private async deleteAlertValue(categoryId: number, valueId: number): Promise<void> {
        try {
            await this.kv.deleteValue(categoryId, valueId);
        } catch (error) {
            if ((await this.readPlaylistCategory()).alerts.some((a) => a.valueId === valueId)) throw error;
        }
    }

    /** Every playlist with what the playlists page shows of it, sorted by name. */
    async listPlaylists(shows: (slide: SlideDoc) => boolean = (s) => s.enabled): Promise<PlaylistOverview[]> {
        const running = await this.readRunningScreens();
        const screens = running.screens.map((s) => s.doc);
        const slides = new Map((await this.readSlides()).docs.map((s) => [s.doc.id, s.doc]));
        const docs = running.playlists.map((p) => p.doc);
        const overviews = running.playlists.map(({ doc }) => {
            const own = doc.slideIds.map((id) => slides.get(id)).filter((s): s is SlideDoc => s !== undefined);
            const editedAt = playlistStand(doc, own) ?? '';
            return {
                playlist: withPlaylistDefaults(doc, screens),
                firstSlide: own.find(shows) ?? own[0] ?? null,
                slideCount: own.length,
                media: [] as MediaDoc[],
                screens: screensShowing(doc.id, screens),
                embeddedScreens: screensShowing(doc.id, screens, docs).filter((s) => !screensShowing(doc.id, screens).some((own) => own.id === s.id)),
                embeddedIn: embeddersOf(doc.id, docs).map((p) => ({ id: p.id, name: withPlaylistDefaults(p, screens).name })),
                editedAt: editedAt || null,
                // savePlaylist stamps a playlist and its slides alike – a newer slide names the playlist it was saved from.
                editedBy:
                    (doc.updatedAt === editedAt ? doc : running.playlists.find((p) => p.doc.updatedAt === editedAt)?.doc)?.updatedBy ||
                    null,
            };
        });
        const mediaIds = new Set(overviews.flatMap((o) => (o.firstSlide ? referencedMedia(o.firstSlide) : [])));
        if (mediaIds.size) {
            const media = (await this.readAll('media', this.readOwnMedia)).docs.map((m) => m.doc);
            for (const o of overviews) {
                const ids = o.firstSlide ? referencedMedia(o.firstSlide) : [];
                o.media = media.filter((m) => ids.includes(m.id));
            }
        }
        return overviews.sort((a, b) => a.playlist.name.localeCompare(b.playlist.name, LOCALE));
    }

    /**
     * One playlist with its slides and media – what the editor opens. `extraSlideIds` are slides of a draft that
     * are not published yet (linked ones taken over): `sharedWith` is worked out for them as well. `extraEmbedIds` are
     * embedded presentations of a draft that the published one does not embed (Plan.md 120).
     */
    async loadPlaylist(id: string, extraSlideIds: string[] = [], extraEmbedIds: string[] = []): Promise<LoadedPlaylist> {
        const running = await this.readRunningScreens();
        const stored = running.playlists.find((p) => p.doc.id === id);
        if (!stored) throw new PlaylistNotFoundError(id);
        const screens = running.screens.map((s) => s.doc);
        const issues = [...running.issues];

        const slidesRead = await this.readSlides();
        issues.push(...slidesRead.issues);
        const byId = new Map(slidesRead.docs.map((s) => [s.doc.id, s.doc]));
        const slides = stored.doc.slideIds.map((sid) => byId.get(sid)).filter((s): s is SlideDoc => !!s);
        for (const sid of stored.doc.slideIds) {
            if (!byId.has(sid)) issues.push({ documentId: sid, message: tr.slideMissing });
        }

        const mediaIds = new Set(slides.flatMap(referencedMedia));
        const mediaRead = mediaIds.size ? await this.readAll('media', this.readOwnMedia) : { docs: [], issues: [] };
        const media = mediaRead.docs.map((m) => m.doc).filter((m) => mediaIds.has(m.id));
        const sharedWith: LoadedPlaylist['sharedWith'] = {};
        for (const sid of new Set([...stored.doc.slideIds, ...extraSlideIds])) {
            const others = running.playlists
                .filter((p) => p.doc.id !== id && p.doc.slideIds.includes(sid))
                .map((p) => ({ id: p.doc.id, name: withPlaylistDefaults(p.doc, screens).name }))
                .sort((a, b) => a.name.localeCompare(b.name, LOCALE));
            if (others.length) sharedWith[sid] = others;
        }
        const embedded = [...new Set([...(stored.doc.embeds ?? []).map((e) => e.playlistId), ...extraEmbedIds])].flatMap((eid) => {
            const inner = running.playlists.find((p) => p.doc.id === eid);
            if (!inner) return [];
            return [{
                playlist: withPlaylistDefaults(inner.doc, screens),
                slides: inner.doc.slideIds.map((sid) => byId.get(sid)).filter((s): s is SlideDoc => !!s),
            }];
        });
        const docs = running.playlists.map((p) => p.doc);
        const embeddedIn = embeddersOf(id, docs).map((p) => ({ id: p.id, name: withPlaylistDefaults(p, screens).name }));
        return {
            playlist: withPlaylistDefaults(stored.doc, screens),
            slides,
            extraSlides: extraSlideIds.filter((sid) => !stored.doc.slideIds.includes(sid)).flatMap((sid) => byId.get(sid) ?? []),
            media,
            screens: screensShowing(id, screens, docs),
            sharedWith,
            embedded,
            embeddedIn,
            issues: [...issues, ...mediaRead.issues],
        };
    }

    /** A new playlist with one empty slide – an empty playlist would show nothing. */
    async createPlaylist(
        options: { name: string; stage: { width: number; height: number } },
        updatedBy: string,
        now = new Date(),
    ): Promise<StagedPlaylist> {
        const slide: SlideDoc = {
            schema: { ...SCHEMA_VERSION },
            kind: 'slide',
            id: crypto.randomUUID(),
            name: tr.newSlide,
            durationSeconds: 10,
            enabled: true,
            // In the theme's colour (Plan.md, 27), like every slide added in the editor.
            background: { kind: 'solid', color: (await this.loadTheme().catch(() => null))?.background ?? '#1e293b' },
            blocks: [],
            updatedAt: now.toISOString(),
        };
        const playlist: StagedPlaylist = {
            schema: { ...SCHEMA_VERSION },
            kind: 'playlist',
            id: crypto.randomUUID(),
            name: options.name.trim() || tr.newPlaylist,
            slideIds: [slide.id],
            stage: { ...options.stage },
            revision: 1,
            updatedBy,
            updatedAt: now.toISOString(),
        };
        const texts = { slide: serialize(slide), playlist: serialize(playlist) };
        const ids = await this.ensureCategories();
        await this.kv.createValue(ids.slides, texts.slide);
        await this.kv.createValue(ids.playlists, texts.playlist);
        this.log({ area: 'playlist', targetId: playlist.id, targetName: playlist.name, action: 'created', by: updatedBy, now });
        return playlist;
    }

    /**
     * A copy of a playlist with copies of its slides – changing the copy never
     * changes the original. With `linked` the copy shows the very same slides
     * instead (Plan.md 49): nothing is written for them. Screens are not told:
     * the copy runs nowhere until a schedule chooses it.
     */
    async duplicatePlaylist(
        id: string,
        updatedBy: string,
        now = new Date(),
        options: { linked?: boolean } = {},
    ): Promise<StagedPlaylist> {
        const source = await this.loadPlaylist(id);
        const time = now.toISOString();
        const byId = new Map(source.slides.map((s) => [s.id, s]));
        const slides = source.playlist.slideIds.flatMap((slideId) => {
            const slide = byId.get(slideId);
            if (!slide) return [];
            return [options.linked ? slide : copySlide(slide, time)];
        });
        const playlist: StagedPlaylist = {
            schema: { ...SCHEMA_VERSION },
            kind: 'playlist',
            id: crypto.randomUUID(),
            name: tr.copyOf(source.playlist.name),
            slideIds: slides.map((s) => s.id),
            stage: { ...source.playlist.stage },
            ...(source.playlist.progress ? { progress: true } : {}),
            ...(source.playlist.progressPlacement === 'edge' ? { progressPlacement: 'edge' as const } : {}),
            ...(source.playlist.progressStyle === 'segments' ? { progressStyle: 'segments' as const } : {}),
            ...(source.playlist.advance && source.playlist.advance !== 'time' ? { advance: source.playlist.advance } : {}),
            // The copy embeds the same main part (Plan.md 120); a slide skipped above counts no more in the positions.
            ...(source.playlist.embeds?.length ? { embeds: source.playlist.embeds.map((e) => ({ ...e, position: Math.min(e.position, slides.length) })) } : {}),
            revision: 1,
            updatedBy,
            updatedAt: time,
        };
        const ids = await this.ensureCategories();
        if (!options.linked) for (const slide of slides) await this.kv.createValue(ids.slides, serialize(slide));
        await this.kv.createValue(ids.playlists, serialize(playlist));
        this.log({
            area: 'playlist',
            targetId: playlist.id,
            targetName: playlist.name,
            action: 'duplicated',
            details: [`source:${source.playlist.name}`],
            by: updatedBy,
            now,
        });
        return playlist;
    }

    /**
     * The designers' save (Plan.md, F): one playlist and its slides. Slides
     * first, the playlist last and with the revision – two designers saving the
     * same playlist notice each other. A save that breaks off halfway leaves the
     * old order, but slides already written show at once (the store has no
     * transactions); {@link PartialPublishError} names them, so that saving again
     * finishes the job. Screens and schedules stay untouched.
     *
     * With `changedSlideIds` only those slides are written (Plan.md 49): a
     * slide that another playlist shows too must not be overwritten with the
     * stale copy this editor loaded. Of the slides to write, a shared one is
     * checked against its `updatedAt` first; everything is checked before the
     * first write.
     */
    async savePlaylist(bundle: PlaylistBundle, options: SaveOptions): Promise<StagedPlaylist> {
        const now = (options.now ?? new Date()).toISOString();
        const slideIds = new Set(bundle.slides.map((s) => s.id));
        const missing = bundle.playlist.slideIds.find((id) => !slideIds.has(id));
        if (missing) throw new Error(tr.slideMissingInStore(missing));

        const running = await this.readRunningScreens();
        const stored = running.playlists.find((p) => p.doc.id === bundle.playlist.id);
        if (!stored) throw new PlaylistNotFoundError(bundle.playlist.id);
        const current = stored.doc.revision ?? 0;
        // The last try did arrive, only its answer was lost: the newer state is one's own.
        const ownAttempt = options.attemptAt !== undefined && stored.doc.updatedAt === options.attemptAt && stored.doc.updatedBy === options.updatedBy;
        if (current !== (options.expectedRevision ?? 0) && !ownAttempt) {
            throw new ConflictError({
                name: withPlaylistDefaults(stored.doc, running.screens.map((s) => s.doc)).name,
                revision: current,
                updatedBy: stored.doc.updatedBy,
                updatedAt: stored.doc.updatedAt,
            });
        }
        // Plan.md 120: one level only – checked before the first write.
        for (const embed of bundle.playlist.embeds ?? []) {
            const inner = running.playlists.find((p) => p.doc.id === embed.playlistId);
            if (!inner) throw new Error(tr.embedMissing(embed.playlistId));
            const innerStaged = withPlaylistDefaults(inner.doc, running.screens.map((s) => s.doc));
            if (!sameStage(innerStaged.stage, bundle.playlist.stage)) throw new Error(tr.otherFormat(innerStaged.name, bundle.playlist.name));
            if (inner.doc.embeds?.length) throw new Error(tr.embedEmbeds(innerStaged.name));
        }
        if (bundle.playlist.embeds?.length) {
            const embeddedBy = running.playlists.filter((p) => p.doc.id !== bundle.playlist.id && p.doc.embeds?.some((e) => e.playlistId === bundle.playlist.id));
            if (embeddedBy.length) throw new Error(tr.embedEmbedded(embeddedBy.map((p) => p.doc.name).join(', ')));
        }
        const playlist: StagedPlaylist = {
            ...bundle.playlist,
            schema: { ...SCHEMA_VERSION },
            revision: current + 1,
            updatedBy: options.updatedBy,
            updatedAt: now,
        };
        if (bundle.playlist.banner) playlist.banner = stampBanner(stored.doc.banner, bundle.playlist.banner, options.updatedBy, now);
        const changed = options.changedSlideIds ? new Set(options.changedSlideIds) : null;
        const storedSlides = await this.valueIdsById('slides');
        // One missing in the store is written as well: another designer may have removed it from the last playlist showing it.
        const toWrite = bundle.slides.filter((doc) => !changed || changed.has(doc.id) || !storedSlides.has(doc.id));

        const screens = running.screens.map((s) => s.doc);
        const others = running.playlists.filter((p) => p.doc.id !== bundle.playlist.id);
        const sharedIds = new Set(others.flatMap((p) => p.doc.slideIds));
        const shared = toWrite.filter((doc) => sharedIds.has(doc.id));
        // Read once, for the shared slides and for the version to keep.
        let slidesRead: Map<string, SlideDoc> | null = null;
        const storedDocs = async () => (slidesRead ??= new Map((await this.readSlides()).docs.map((s) => [s.doc.id, s.doc])));
        if (shared.length) {
            const onDiskById = await storedDocs();
            for (const doc of shared) {
                const onDisk = onDiskById.get(doc.id);
                if (!onDisk || onDisk.updatedAt === doc.updatedAt) continue;
                // Already there, only the time differs: this very save reached the store before, though its answer did not come back.
                if (sameSlide(onDisk, doc)) continue;
                // savePlaylist stamps a playlist and its slides with the same time – that finds who saved the slide.
                const saver = others.find((p) => p.doc.slideIds.includes(doc.id) && p.doc.updatedAt === onDisk.updatedAt);
                throw new SlideConflictError({
                    slide: { id: onDisk.id, name: onDisk.name },
                    playlist: saver ? withPlaylistDefaults(saver.doc, screens).name : null,
                    updatedBy: saver?.doc.updatedBy,
                    updatedAt: onDisk.updatedAt,
                });
            }
        }
        const slides = toWrite.map((doc) => serialize({ ...doc, schema: { ...SCHEMA_VERSION }, updatedAt: now }));
        const text = serialize(playlist);

        const ids = await this.ensureCategories();
        this.kv.assertWritable(ids.playlists, [stored.valueId]);
        this.kv.assertWritable(ids.slides, toWrite.map((doc) => storedSlides.get(doc.id)));
        // Before the first slide is written (Plan.md 161 H). Publishing matters more than keeping: a failure only warns.
        try {
            await this.keepPrevious(withPlaylistDefaults(stored.doc, screens), playlist, toWrite, storedDocs, options, now);
        } catch (error) {
            console.warn('Die vorherige Fassung konnte nicht aufgehoben werden:', error);
            // The one kept before is no longer the version before this publishing.
            await this.drafts.discardPrevious(playlist.id).catch(() => undefined);
        }
        const written: string[] = [];
        try {
            for (const [i, doc] of toWrite.entries()) {
                await this.upsert(ids.slides, storedSlides.get(doc.id), slides[i]!);
                written.push(doc.id);
            }
            await this.kv.updateValue(ids.playlists, stored.valueId, text);
        } catch (error) {
            throw new PartialPublishError(written, now, error);
        }
        const before = new Set(stored.doc.slideIds);
        const names = new Map(bundle.slides.map((s) => [s.id, s.name]));
        const removed = stored.doc.slideIds.filter((id) => !playlist.slideIds.includes(id)).length;
        const embedsBefore = new Set((stored.doc.embeds ?? []).map((e) => e.playlistId));
        const embedsAfter = new Set((playlist.embeds ?? []).map((e) => e.playlistId));
        const nameOf = (embedId: string) => {
            const doc = running.playlists.find((p) => p.doc.id === embedId)?.doc;
            return doc ? withPlaylistDefaults(doc, screens).name : '';
        };
        this.log({
            area: 'playlist',
            targetId: playlist.id,
            targetName: playlist.name,
            action: 'published',
            details: [
                ...toWrite.filter((s) => before.has(s.id)).map((s) => `changed:${s.name}`),
                ...playlist.slideIds.filter((id) => !before.has(id)).map((id) => `added:${names.get(id) ?? ''}`),
                ...(removed ? [`removed:${removed}`] : []),
                ...[...embedsAfter].filter((e) => !embedsBefore.has(e)).map((e) => `embedded:${nameOf(e)}`),
                ...[...embedsBefore].filter((e) => !embedsAfter.has(e)).map((e) => `unembedded:${nameOf(e)}`),
            ],
            by: options.updatedBy,
            now: options.now,
        });
        return playlist;
    }

    /**
     * Keeps what publishing is about to replace: the playlist as stored, and of its slides those that are overwritten or
     * removed. After a try that broke off the stored state is half new already: the version kept by that try stays and only
     * gains slides – none, when it kept none. It is told by its `publishedAt`: still the time of the stored playlist, which
     * is written last. That holds for whoever publishes next, also after a reload.
     */
    private async keepPrevious(
        before: PlaylistDoc,
        after: PlaylistDoc,
        toWrite: readonly SlideDoc[],
        storedDocs: () => Promise<Map<string, SlideDoc>>,
        options: SaveOptions,
        now: string,
    ): Promise<void> {
        if ((await this.drafts.categoryId()) === null) return;
        const last = await this.drafts.loadPrevious(before.id);
        const brokeOff = before.updatedAt !== undefined && last?.playlist.publishedAt === before.updatedAt && last.playlist.updatedAt !== before.updatedAt;
        // All of the last try arrived, only its answer was lost.
        const arrived = options.attemptAt !== undefined && options.attemptAt === before.updatedAt && last?.playlist.updatedAt === options.attemptAt;
        const kept = brokeOff || arrived ? last : null;
        if (options.attemptAt !== undefined && !kept) return;
        const head = kept?.playlist ?? { ...before, publishedBy: before.updatedBy, publishedAt: before.updatedAt };
        const old = new Set(head.slideIds);
        const removed = before.slideIds.filter((id) => !after.slideIds.includes(id));
        const docs = toWrite.length || removed.length ? await storedDocs() : new Map<string, SlideDoc>();
        const overwritten = toWrite.filter((doc) => {
            const onDisk = docs.get(doc.id);
            return !!onDisk && !sameSlide(onDisk, doc);
        });
        const held = new Set(kept?.slides.map((s) => s.id));
        const added = [...overwritten.map((s) => s.id), ...removed].flatMap((id) => (old.has(id) && !held.has(id) ? (docs.get(id) ?? []) : []));
        const time = { updatedBy: options.updatedBy, now: new Date(now) };
        if (!kept) {
            const same = JSON.stringify(playlistContent(before)) === JSON.stringify(playlistContent(after));
            if (same && !overwritten.length) return;
            if (!before.slideIds.length) return this.drafts.discardPrevious(before.id);
        }
        await this.drafts.savePrevious(head, [...(kept?.slides ?? []), ...added], time);
    }

    /**
     * Sets or clears the band on several playlists at once, for "Hinweise"
     * (Plan.md, Nächste Schritte 34): only the playlist documents, never
     * their slides. Every revision is checked before anything is written, so
     * a conflict on one playlist does not leave the others half-saved. One that
     * already has the wanted band is left alone – so trying again after a save
     * that broke off halfway is no conflict with one's own first half.
     */
    async saveBanners(
        changes: { playlistId: string; expectedRevision: number; banner: Banner | null }[],
        options: { updatedBy: string; now?: Date },
    ): Promise<StagedPlaylist[]> {
        const now = (options.now ?? new Date()).toISOString();
        const running = await this.readRunningScreens();
        const targets = changes.flatMap((change) => {
            const stored = running.playlists.find((p) => p.doc.id === change.playlistId);
            if (!stored) throw new PlaylistNotFoundError(change.playlistId);
            const current = stored.doc.revision ?? 0;
            if (current !== change.expectedRevision) {
                const has = stored.doc.banner ? bannerKey(stored.doc.banner) : null;
                if (has === (change.banner ? bannerKey(change.banner) : null)) return [];
                throw new ConflictError({
                    name: withPlaylistDefaults(stored.doc, running.screens.map((s) => s.doc)).name,
                    revision: current,
                    updatedBy: stored.doc.updatedBy,
                    updatedAt: stored.doc.updatedAt,
                });
            }
            return [{ change, stored }];
        });

        const ids = await this.ensureCategories();
        this.kv.assertWritable(ids.playlists, targets.map(({ stored }) => stored.valueId));
        const saved: StagedPlaylist[] = [];
        for (const { change, stored } of targets) {
            const playlist: StagedPlaylist = {
                ...withPlaylistDefaults(stored.doc, running.screens.map((s) => s.doc)),
                schema: { ...SCHEMA_VERSION },
                revision: (stored.doc.revision ?? 0) + 1,
                updatedBy: options.updatedBy,
                updatedAt: now,
            };
            if (change.banner) playlist.banner = stampBanner(stored.doc.banner, change.banner, options.updatedBy, now);
            else delete playlist.banner;
            await this.kv.updateValue(ids.playlists, stored.valueId, serialize(playlist));
            saved.push(playlist);
            this.log({
                area: 'playlist',
                targetId: playlist.id,
                targetName: playlist.name,
                action: 'banners',
                details: [change.banner ? 'banner:set' : 'banner:cleared'],
                by: options.updatedBy,
                now: options.now,
            });
        }
        return saved;
    }

    /** Deletes a playlist no screen shows, its draft and kept version, and the slides no other playlist and no draft lists. */
    async deletePlaylist(id: string): Promise<void> {
        const running = await this.readRunningScreens();
        const stored = running.playlists.find((p) => p.doc.id === id);
        if (!stored) return;
        // Embedded somewhere (Plan.md 120): the presentations embedding it would lose those slides – named, not their screens.
        const screens = running.screens.map((s) => s.doc);
        const embedders = embeddersOf(id, running.playlists.map((p) => p.doc));
        if (embedders.length) throw new PlaylistEmbeddedError(embedders.map((p) => withPlaylistDefaults(p, screens).name));
        const users = screensShowing(id, screens);
        if (users.length) throw new PlaylistInUseError(users.map((s) => s.name));
        const ids = await this.ensureCategories();
        await this.kv.deleteValue(ids.playlists, stored.valueId);
        this.log({ area: 'playlist', targetId: id, targetName: stored.doc.name, action: 'deleted' });
        try {
            await this.drafts.discard(id);
        } catch (error) {
            console.warn('Der Entwurf der Präsentation konnte nicht verworfen werden:', error);
        }
        try {
            await this.drafts.discardPrevious(id);
        } catch (error) {
            console.warn('Die vorherige Fassung der Präsentation konnte nicht gelöscht werden:', error);
        }
        await this.tidySlides();
    }

    /**
     * The designers' choice of what runs on a screen when (Plan.md, F;
     * Nächste Schritte 17): only the schedule document, against its own
     * revision. `expectedRevision` is null while the screen has none yet.
     */
    async saveSchedule(
        screenId: string,
        choice: { defaultPlaylistId: string; rules: ScheduleRule[] },
        options: SaveOptions,
    ): Promise<ScheduleDoc> {
        const running = await this.readRunningScreens();
        const current = running.screens.find((s) => s.doc.id === screenId);
        if (!current) throw new ScreenNotFoundError(screenId);
        const existing = current.schedule;
        if (existing ? existing.revision !== options.expectedRevision : options.expectedRevision !== null) {
            throw new ConflictError({
                name: current.doc.name,
                revision: existing?.revision ?? 0,
                updatedBy: existing?.updatedBy,
                updatedAt: existing?.updatedAt,
            });
        }
        const playlists = new Map(running.playlists.map((p) => [p.doc.id, p.doc]));
        const screens = running.screens.map((s) => s.doc);
        for (const id of [choice.defaultPlaylistId, ...choice.rules.map((r) => r.playlistId)]) {
            const playlist = playlists.get(id);
            if (!playlist) throw new PlaylistNotFoundError(id);
            const staged = withPlaylistDefaults(playlist, screens);
            if (!sameStage(staged.stage, current.doc.stage)) {
                throw new Error(tr.otherFormat(staged.name, current.doc.name));
            }
        }
        const schedule: ScheduleDoc = {
            schema: { ...SCHEMA_VERSION },
            kind: 'schedule',
            id: scheduleIdFor(screenId),
            screenId,
            defaultPlaylistId: choice.defaultPlaylistId,
            rules: choice.rules,
            revision: (existing?.revision ?? 0) + 1,
            updatedBy: options.updatedBy,
            updatedAt: (options.now ?? new Date()).toISOString(),
        };
        const text = serialize(schedule);
        const ids = await this.ensureCategories();
        const stored = running.schedules.find((s) => s.doc.screenId === screenId);
        await this.upsert(ids.playlists, stored?.valueId, text);
        this.log({
            area: 'screen',
            targetId: screenId,
            targetName: current.doc.name,
            action: 'schedule',
            details: [`rules:${choice.rules.length}`],
            by: options.updatedBy,
            now: options.now,
        });
        return schedule;
    }

    /**
     * The administrators' part of a screen (Plan.md, F): name and overscan,
     * written to the index only. Checked against the index revision, so two
     * administrators do not overwrite each other unnoticed.
     */
    async saveScreenSettings(
        screenId: string,
        patch: Partial<Pick<ScreenDoc, 'name' | 'overscanPercent' | 'interactive' | 'interactionWaitSeconds' | 'interactionArrows' | 'presenterKeys'>>,
        options: SaveOptions,
    ): Promise<ScreenDoc> {
        const ids = await this.ensureCategories();
        const { docs } = await this.readScreens();
        const existing = docs.find((s) => s.doc.id === screenId);
        if (!existing) throw new ScreenNotFoundError(screenId);
        if (existing.doc.revision !== options.expectedRevision) throw new ConflictError(existing.doc);
        const screen: ScreenDoc = {
            ...existing.doc,
            ...patch,
            revision: existing.doc.revision + 1,
            updatedBy: options.updatedBy,
            updatedAt: (options.now ?? new Date()).toISOString(),
        };
        await this.upsert(ids.screens, existing.valueId, serialize(screen));
        this.log({
            area: 'screen',
            targetId: screen.id,
            targetName: screen.name,
            action: 'settings',
            details: [
                ...(patch.name !== undefined && patch.name !== existing.doc.name ? [`renamed:${existing.doc.name}`] : []),
                ...(patch.overscanPercent !== undefined && patch.overscanPercent !== existing.doc.overscanPercent ? ['overscan'] : []),
                ...(INTERACTION_KEYS.some((key) => patch[key] !== undefined && patch[key] !== (existing.doc[key] ?? INTERACTION_DEFAULTS[key]))
                    ? ['interaction']
                    : []),
            ],
            by: options.updatedBy,
            now: options.now,
        });
        return screen;
    }

    async listMedia(): Promise<MediaDoc[]> {
        return (await this.readAll('media', this.readOwnMedia)).docs.map((m) => m.doc);
    }

    /** The module settings; none yet is not an error, it is the state before the setup. */
    async loadSettings(): Promise<SettingsDoc | null> {
        const { docs } = await this.readAll('settings', readSettings);
        return docs.find((d) => d.doc.id === SETTINGS_ID)?.doc ?? null;
    }

    async saveSettings(doc: Omit<SettingsDoc, 'id' | 'kind'>): Promise<void> {
        const ids = await this.ensureCategories();
        const text = serialize({ ...doc, id: SETTINGS_ID, kind: 'settings' });
        const stored = await this.valueIdsById('settings');
        await this.upsert(ids.settings, stored.get(SETTINGS_ID), text);
        this.log({ area: 'settings', targetId: SETTINGS_ID, targetName: tr.settingsName, action: 'settings' });
    }

    /** Every calendar a screen shows or switches on – what a device must be able to read. */
    async calendarIdsInUse(): Promise<number[]> {
        const [{ screens }, slides] = await Promise.all([this.readRunningScreens(), this.readShownSlides()]);
        const ids = new Set<number>();
        for (const block of slides.flatMap((s) => s.blocks)) {
            blockCalendarIds(block).forEach((id) => ids.add(id));
        }
        for (const rule of screens.flatMap((s) => s.doc.schedule)) {
            if (rule.kind === 'appointment') rule.calendarIds.forEach((id) => ids.add(id));
        }
        return [...ids].sort((a, b) => a - b);
    }

    /** The calendars of every block that shows services – what a device must see the events of (Plan.md 51). */
    async serviceCalendarIdsInUse(): Promise<number[]> {
        const slides = await this.readShownSlides();
        const ids = new Set<number>();
        for (const block of slides.flatMap((s) => s.blocks)) {
            if (appointmentServiceIds(block).length) blockCalendarIds(block).forEach((id) => ids.add(id));
        }
        return [...ids].sort((a, b) => a - b);
    }

    /** The calendars of every `agenda` and `songsheet` block and of every rule that ends with the agenda – what a device must see the live agenda of (Plan.md 118, G81). */
    async agendaCalendarIdsInUse(): Promise<number[]> {
        const [{ screens }, slides] = await Promise.all([this.readRunningScreens(), this.readShownSlides()]);
        const ids = new Set<number>();
        for (const screen of screens) agendaRuleCalendars(screen.doc).forEach((id) => ids.add(id));
        for (const block of slides.flatMap((s) => s.blocks)) {
            if (block.type === 'agenda' || block.type === 'songsheet') blockCalendarIds(block).forEach((id) => ids.add(id));
        }
        return [...ids].sort((a, b) => a - b);
    }

    /** The service groups whose notes a card-layout block "Ablauf" shows – what a device may need 304 for (Plan.md 119, G84). */
    async agendaServiceGroupIdsInUse(): Promise<number[]> {
        const slides = await this.readShownSlides();
        const ids = new Set<number>();
        for (const block of slides.flatMap((s) => s.blocks)) {
            if (block.type === 'agenda' && block.layout === 'card') (block.serviceGroupIds ?? []).forEach((id) => ids.add(id));
        }
        return [...ids].sort((a, b) => a - b);
    }

    /** Every room a screen's `rooms` blocks show – what a device must be able to see (G45). */
    async roomIdsInUse(): Promise<number[]> {
        const slides = await this.readShownSlides();
        const ids = new Set<number>();
        for (const block of slides.flatMap((s) => s.blocks)) {
            if (block.type === 'rooms') block.rooms.forEach((r) => ids.add(r.resourceId));
        }
        return [...ids].sort((a, b) => a - b);
    }

    /** Whether any block shows the rooms of its appointments – then a device must see every room (Plan.md 50). */
    async appointmentRoomsInUse(): Promise<boolean> {
        const slides = await this.readShownSlides();
        return needsAppointmentRooms(slides.flatMap((s) => s.blocks));
    }

    /** Whether any slide shows a video – then a device must see the wiki category (Plan.md 52). */
    async videoInUse(): Promise<boolean> {
        const slides = await this.readShownSlides();
        return slides.some((s) => s.blocks.some((b) => b.type === 'video' && !!b.mediaId));
    }

    /** Whether any slide shows the block "Personen" – then a device must see the people group (Plan.md 112). */
    async peopleInUse(): Promise<boolean> {
        const slides = await this.readShownSlides();
        return slides.some((s) => s.blocks.some((b) => b.type === 'people'));
    }

    /** Whether any slide shows the block "Liedblatt" – then a device must see the song categories (Plan.md 121). */
    async songsheetInUse(): Promise<boolean> {
        const slides = await this.readShownSlides();
        return slides.some((s) => s.blocks.some((b) => b.type === 'songsheet'));
    }

    async saveMedia(doc: MediaDoc): Promise<void> {
        const ids = await this.ensureCategories();
        const text = serialize(doc);
        const stored = await this.valueIdsById('media');
        await this.upsert(ids.media, stored.get(doc.id), text);
        this.log({ area: 'media', targetId: doc.id, targetName: doc.name, action: stored.has(doc.id) ? 'saved' : 'created' });
    }

    async deleteMedia(id: string): Promise<void> {
        const ids = await this.ensureCategories();
        const valueId = (await this.valueIdsById('media')).get(id);
        if (valueId === undefined) return;
        const name = (await this.listMedia().catch(() => [])).find((m) => m.id === id)?.name ?? id;
        await this.kv.deleteValue(ids.media, valueId);
        this.log({ area: 'media', targetId: id, targetName: name, action: 'deleted' });
    }

    /**
     * Where every medium is needed, by media id (Plan.md, Nächste Schritte 18):
     * one pass over screens, playlists and slides for the whole library, not
     * one per image. Slide drafts and templates count like published slides – the library
     * deletes for good, and what it calls unused must not be missing somewhere. Derived, never stored – so it cannot go stale.
     */
    async mediaUses(): Promise<Map<string, MediaUse[]>> {
        const running = await this.readRunningScreens();
        const screens = running.screens.map((s) => s.doc);
        const slides = new Map((await this.readShownSlides()).map((s) => [s.id, s]));
        const templates = new Map(running.templates.map((t) => [t.doc.id, t.doc]));
        const names = new Map(running.playlists.map(({ doc }) => [doc.id, withPlaylistDefaults(doc, screens).name]));
        const uses = new Map<string, MediaUse[]>();
        const add = (content: Pick<SlideDoc, 'blocks'> & Partial<Pick<SlideDoc, 'background'>>, use: MediaUse) => {
            for (const mediaId of new Set(referencedMedia(content))) uses.set(mediaId, [...(uses.get(mediaId) ?? []), use]);
        };
        for (const { doc } of running.playlists) {
            const playlist = { id: doc.id, name: names.get(doc.id)! };
            const showing = screensShowing(doc.id, screens, running.playlists.map((p) => p.doc));
            for (const slide of doc.slideIds.map((id) => slides.get(id))) {
                if (slide) add(slide, { playlist, slide: { id: slide.id, name: slide.name }, screens: showing });
            }
        }
        for (const { playlistId, slide } of await this.drafts.listSlides()) {
            const playlist = { id: playlistId, name: names.get(playlistId) ?? tr.newPlaylist };
            add(expandTemplates(slide, templates), { playlist, slide: { id: slide.id, name: slide.name }, draft: true, screens: [] });
        }
        for (const template of templates.values()) {
            const named = { id: template.id, name: template.name };
            add(template, { playlist: named, slide: named, template: true, screens: [] });
        }
        return uses;
    }

    /** Where a medium is shown – asked before deleting it, so nobody deletes blind. */
    async mediaUsage(mediaId: string): Promise<MediaUse[]> {
        return (await this.mediaUses()).get(mediaId) ?? [];
    }

    /**
     * Where each custom font is used, by font key: the slides of the playlists and their banners (Plan.md 103). Asked
     * before a font is deleted, so nobody deletes blind. Drafts and unused templates are not counted.
     */
    async fontUses(): Promise<Map<string, FontUse[]>> {
        const running = await this.readRunningScreens();
        const screens = running.screens.map((s) => s.doc);
        const slides = new Map((await this.readShownSlides()).map((s) => [s.id, s]));
        const uses = new Map<string, FontUse[]>();
        const add = (key: string, use: FontUse) => {
            if (key.startsWith(CUSTOM_FONT_PREFIX)) uses.set(key, [...(uses.get(key) ?? []), use]);
        };
        for (const { doc } of running.playlists) {
            const playlist = { id: doc.id, name: withPlaylistDefaults(doc, screens).name };
            if (doc.banner) add(doc.banner.style.fontFamily, { playlist, slide: null, blocks: 1 });
            for (const slide of doc.slideIds.map((id) => slides.get(id))) {
                if (!slide) continue;
                const counts = new Map<string, number>();
                for (const block of slide.blocks) {
                    const key = (block as { style?: { fontFamily?: string } }).style?.fontFamily;
                    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
                }
                for (const [key, blocks] of counts) add(key, { playlist, slide: { id: slide.id, name: slide.name }, blocks });
            }
        }
        return uses;
    }

    /** Removes only the index; playlists are content of their own and stay with their slides (schema 1.4). */
    async deleteScreen(slug: string): Promise<void> {
        const ids = await this.ensureCategories();
        const { docs } = await this.readScreens();
        const target = docs.find((s) => s.doc.slug === slug);
        if (!target) throw new ScreenNotFoundError(slug);
        await this.kv.deleteValue(ids.screens, target.valueId);
        this.log({ area: 'screen', targetId: target.doc.id, targetName: target.doc.name, action: 'deleted' });
    }

    /**
     * Deletes for good the slides that no playlist and no draft lists any more (Plan.md 141, decided by the user on
     * 2026-12-23); gives their number. In doubt it deletes nothing: when a playlist, a screen or a draft cannot be read, or the
     * drafts cannot be seen at all, any slide might still be needed.
     * Slides written within the grace period stay until the next time: their playlist may not have been written yet.
     */
    async deleteUnusedSlides(now = new Date()): Promise<number> {
        const ids = await this.ensureCategories();
        // The slides first, what refers to them after: a slide taken over in between then still counts as used.
        const slides = await this.readSlides();
        const inDrafts = await this.drafts.slideIdsInUse();
        if (!inDrafts) return 0;
        const running = await this.readRunningScreens();
        if (running.issues.length) return 0;
        const used = new Set([...inDrafts, ...running.playlists.flatMap((p) => p.doc.slideIds)]);
        const isOld = (doc: SlideDoc) => !doc.updatedAt || now.getTime() - Date.parse(doc.updatedAt) > ORPHAN_GRACE_MS;
        const unused = slides.docs.filter((s) => !used.has(s.doc.id) && isOld(s.doc));
        if (!unused.length) return 0;
        this.kv.assertWritable(ids.playlists, running.playlists.map((p) => p.valueId));
        this.kv.assertWritable(ids.slides, unused.map((s) => s.valueId));
        for (const s of unused) await this.kv.deleteValue(ids.slides, s.valueId);
        // Someone may have published one of them while they were being deleted, finding it still there: it comes back.
        const listed = new Set((await this.readPlaylistCategory()).playlists.flatMap((p) => p.doc.slideIds));
        const again = unused.filter((s) => listed.has(s.doc.id));
        if (again.length) {
            const stored = await this.valueIdsById('slides');
            for (const { doc } of again) if (!stored.has(doc.id)) await this.kv.createValue(ids.slides, serialize(doc));
        }
        return unused.length - again.length;
    }

    /** {@link deleteUnusedSlides} after something else that did succeed: a failure is no reason to report that as failed. */
    async tidySlides(): Promise<void> {
        try {
            await this.deleteUnusedSlides();
        } catch (error) {
            console.warn('Nicht mehr verwendete Folien konnten nicht gelöscht werden:', error);
        }
    }

    private checkReferences(screen: ScreenDoc, playlists: PlaylistDoc[], slides: SlideDoc[]): void {
        const playlistIds = new Set(playlists.map((p) => p.id));
        const needed = [screen.defaultPlaylistId, ...screen.schedule.map((r) => r.playlistId)];
        const missingPlaylist = needed.find((id) => !playlistIds.has(id));
        if (missingPlaylist) throw new Error(tr.playlistMissingInStore(missingPlaylist));
        const slideIds = new Set(slides.map((s) => s.id));
        const missingSlide = playlists.flatMap((p) => p.slideIds).find((id) => !slideIds.has(id));
        if (missingSlide) throw new Error(tr.slideMissingInStore(missingSlide));
    }

    private async upsert(categoryId: number, valueId: number | undefined, text: string): Promise<void> {
        if (valueId === undefined) await this.kv.createValue(categoryId, text);
        else await this.kv.updateValue(categoryId, valueId, text);
    }

    private async valueIdsById(key: 'slides' | 'playlists' | 'media' | 'settings'): Promise<Map<string, number>> {
        const ids = await this.ensureCategories();
        const values = await this.kv.listValues(ids[key]);
        const map = new Map<string, number>();
        for (const value of values) {
            const id = parseId(value);
            if (id) map.set(id, value.id);
        }
        return map;
    }

    private readScreens() {
        return this.readAll('screens', readScreen);
    }

    /** The category `playlists`, split into playlists, schedule documents (schema 1.2), the theme (1.9), templates (1.41) and the immediate alert (1.79). */
    private async readPlaylistCategory() {
        const read = await this.readAllResults('playlists', readPlaylistOrSchedule);
        const playlists: Stored<PlaylistDoc>[] = [];
        const schedules: Stored<ScheduleDoc>[] = [];
        const templates: Stored<TemplateDoc>[] = [];
        const alerts: Stored<AlertDoc>[] = [];
        let theme: Stored<ThemeDoc> | null = null;
        for (const stored of read.docs) {
            if (stored.doc.kind === 'schedule') schedules.push(stored as Stored<ScheduleDoc>);
            else if (stored.doc.kind === 'theme') theme = { ...stored, doc: this.mediaOrigins.length ? withOwnFonts(stored.doc, this.mediaOrigins) : stored.doc };
            else if (stored.doc.kind === 'template') templates.push(stored as Stored<TemplateDoc>);
            else if (stored.doc.kind === 'alert') alerts.push(stored as Stored<AlertDoc>);
            else playlists.push(stored as Stored<PlaylistDoc>);
        }
        // The first of doubles counts: whoever read back their own and found it alone keeps it.
        alerts.sort((a, b) => a.valueId - b.valueId);
        return { playlists, schedules, theme, templates, alerts, issues: read.issues };
    }

    /** The screens with their schedule documents applied – what devices show and designers edit. */
    private async readRunningScreens() {
        const [screens, category] = await Promise.all([this.readScreens(), this.readPlaylistCategory()]);
        const byScreen = new Map(category.schedules.map((s) => [s.doc.screenId, s.doc]));
        return {
            screens: screens.docs.map((s) => {
                const schedule = byScreen.get(s.doc.id) ?? null;
                return { valueId: s.valueId, doc: withSchedule(s.doc, schedule), schedule };
            }),
            playlists: category.playlists,
            schedules: category.schedules,
            theme: category.theme,
            templates: category.templates,
            alerts: category.alerts,
            issues: [...screens.issues, ...category.issues],
        };
    }

    /**
     * The slides as devices show them: those a playlist lists, every template block already expanded (schema 1.41). A slide
     * taken out of its playlist stays in the store; it must not keep rights of the device alive. With a playlist that
     * cannot be read all slides count – which ones it lists is unknown, and a right taken by mistake empties a screen.
     */
    private async readShownSlides(): Promise<SlideDoc[]> {
        const [slides, { templates, playlists, issues }] = await Promise.all([this.readSlides(), this.readPlaylistCategory()]);
        const byId = new Map(templates.map((t) => [t.doc.id, t.doc]));
        const listed = new Set(playlists.flatMap((p) => p.doc.slideIds));
        return slides.docs.filter((s) => issues.length > 0 || listed.has(s.doc.id)).map((s) => expandTemplates(s.doc, byId));
    }

    private async readSlides() {
        const ids = await this.ensureCategories();
        const values = await this.kv.listValues(ids.slides);
        const docs: Stored<SlideDoc>[] = [];
        const issues: ReadIssue[] = [];
        for (const value of values) {
            try {
                const { doc, issues: slideIssues } = readSlide(JSON.parse(value.value));
                docs.push({ valueId: value.id, doc });
                issues.push(...slideIssues);
            } catch (error) {
                rethrowIfTooNew(error);
                issues.push({ documentId: `slides/${value.id}`, message: errorMessage(error) });
            }
        }
        return { docs, issues };
    }

    private readAll<T>(key: CategoryKey, read: (raw: unknown) => T) {
        return this.readAllResults(key, (raw) => ({ doc: read(raw), issues: [] }));
    }

    /** Like {@link readAll} for readers that report what they skipped inside a document (templates, 1.41). */
    private async readAllResults<T>(key: CategoryKey, read: (raw: unknown) => ReadResult<T>) {
        const ids = await this.ensureCategories();
        const values = await this.kv.listValues(ids[key]);
        const docs: Stored<T>[] = [];
        const issues: ReadIssue[] = [];
        for (const value of values) {
            try {
                const result = read(JSON.parse(value.value));
                docs.push({ valueId: value.id, doc: result.doc });
                issues.push(...result.issues);
            } catch (error) {
                rethrowIfTooNew(error);
                issues.push({ documentId: `${key}/${value.id}`, message: errorMessage(error) });
            }
        }
        return { docs, issues };
    }

    private async createMissingCategories(): Promise<Record<CategoryKey, number>> {
        const existing: KvCategory[] = await this.kv.listCategories();
        const result = {} as Record<CategoryKey, number>;
        for (const [shorty, meta] of Object.entries(CATEGORIES) as [CategoryKey, (typeof CATEGORIES)[CategoryKey]][]) {
            const found = existing.find((c) => c.shorty === shorty);
            result[shorty] = found ? found.id : (await this.kv.createCategory({ shorty, ...meta })).id;
        }
        return result;
    }
}

function alertFor(alert: AlertDoc | undefined, screenId: string): AlertDoc | null {
    return alert?.screenIds.includes(screenId) ? alert : null;
}

/** Same revision, but sent after the one the editor knew was ended. */
function isOtherAlert(stored: AlertDoc, expectedUpdatedAt: string | undefined): boolean {
    return expectedUpdatedAt !== undefined && stored.updatedAt !== expectedUpdatedAt;
}

/** Revision 0 in the conflict: there is none any more. */
function alertConflict(stored: AlertDoc | undefined, title: string): ConflictError {
    return new ConflictError({
        name: stored?.title ?? title,
        revision: stored?.revision ?? 0,
        updatedBy: stored?.updatedBy,
        updatedAt: stored?.updatedAt,
    });
}

function referencedMedia(slide: Pick<SlideDoc, 'blocks'> & Partial<Pick<SlideDoc, 'background'>>): string[] {
    const ids = slide.blocks.flatMap((b) => {
        if (b.type === 'image' && b.mediaId) return [b.mediaId];
        if (b.type === 'church-header' && b.logoMediaId) return [b.logoMediaId];
        if (b.type === 'slideshow') return b.mediaIds;
        if (b.type === 'video' && b.mediaId) return [b.mediaId];
        return [];
    });
    if (slide.background?.kind === 'media') ids.push(slide.background.mediaId);
    return ids;
}

function parseId(value: KvValue): string | null {
    try {
        const id = (JSON.parse(value.value) as { id?: unknown }).id;
        return typeof id === 'string' ? id : null;
    } catch {
        return null;
    }
}

function rethrowIfTooNew(error: unknown): void {
    if (error instanceof SchemaTooNewError) throw error;
}

/** The same slide but for when and with which version it was stored; both read by this build, so the keys stand in the same order. */
function sameSlide(a: SlideDoc, b: SlideDoc): boolean {
    const content = (doc: SlideDoc) => serialize({ ...doc, schema: { ...SCHEMA_VERSION }, updatedAt: '' });
    return content(a) === content(b);
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/** A slide with fresh ids for itself and its blocks, under its own name. */
export function copySlide(slide: SlideDoc, updatedAt?: string): SlideDoc {
    const copy = JSON.parse(JSON.stringify(slide)) as SlideDoc;
    return {
        ...copy,
        schema: { ...SCHEMA_VERSION },
        id: crypto.randomUUID(),
        blocks: copy.blocks.map((b) => ({ ...b, id: crypto.randomUUID() })),
        ...(updatedAt ? { updatedAt } : {}),
    };
}

/** The playlists that embed this one (Plan.md 120), sorted by name. */
function embeddersOf(playlistId: string, playlists: readonly PlaylistDoc[]): PlaylistDoc[] {
    return playlists
        .filter((p) => p.id !== playlistId && p.embeds?.some((e) => e.playlistId === playlistId))
        .sort((a, b) => a.name.localeCompare(b.name, LOCALE));
}

/**
 * The screens that show the playlist. With `playlists`, also those that show it through a presentation embedding it
 * (Plan.md 120) – what "Wo läuft das?" counts; without, only where it is chosen itself.
 */
function screensShowing(playlistId: string, screens: readonly ScreenDoc[], playlists?: readonly PlaylistDoc[]): ScreenRef[] {
    const ids = new Set([playlistId, ...(playlists ? embeddersOf(playlistId, playlists).map((p) => p.id) : [])]);
    return screens
        .filter((s) => playlistIdsOf(s).some((id) => ids.has(id)))
        .map((s) => ({ id: s.id, slug: s.slug, name: s.name }))
        .sort((a, b) => a.name.localeCompare(b.name, LOCALE));
}
