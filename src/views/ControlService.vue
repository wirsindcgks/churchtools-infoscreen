<script setup lang="ts">
/**
 * The song of the service on the phone page (Plan.md 121 E2, 135 C): the musicians tap the part of the song a stage monitor ("Liedblatt")
 * shows big. A tap writes a choice into the category `steuerung` per event; the player reads it – all songsheets of the event follow.
 * The steps and buttons are the pieces with as many lines as the monitor shows (Plan.md 159); the choice keeps its place in the parts.
 * With `eventId` the page follows the event the monitor shows; without it (no screen released) it lets the musician pick the event.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { failureReason } from '../designer/failure-reason';
import { type ControlDoc, type PartRef } from '../agenda/control';
import { agendaDisplay, clockText, pickEvent, POLL_AFTER_MS, pollableEvents, type AgendaEvent, type AgendaPick, type LivePosition } from '../agenda/live';
import { MAX_SECTION_LINES, pieceIndex, piecesOf, readingParts, sheetOf, songsLeft, songsheetPick } from '../agenda/songsheet';
import { fetchCalendars } from '../ct/api';
import { httpStatus } from '../ct/client';
import { t } from '../i18n/designer';
import { LOCALE } from '../i18n/player';
import { appointmentWindow, churchToolsPlayerData } from '../player/data';
import { usePresenterKeys } from '../player/presenter-keys';
import type { PositionDoc } from '../model/position';
import type { ScreenRepository } from '../store/screen-repository';
import Icon from '../designer/Icon.vue';
import ControlBar from './ControlBar.vue';
import ControlReader from './ControlReader.vue';
import ControlSong from './ControlSong.vue';
import ControlSongCard from './ControlSongCard.vue';
import { controlMemory } from './control-memory';
import { CHECK_MS, directDelay, noteLimit, usePoll } from './control-pace';
import { firstSection, partName, songAfter, stayInSong, type SongEntry } from './song-steps';

/** How long "Wird geladen …" waits where the last visit found nothing. */
const QUIET_MS = 1500;

const props = defineProps<{
    /** `null` while the page still gets it: what the last visit knew shows meanwhile. */
    repository: ScreenRepository | null;
    author: string;
    timeZone: string;
    /** The event the monitor shows; missing – the musician picks one. */
    eventId?: number;
    /** The plan ("Jetzt", "Dann") stands here as a card, where no monitor card carries it. */
    showPlan: boolean;
    /** The reading mode: the sheet alone, nothing that switches the screen. */
    reading: boolean;
    /** What the monitor reports (Plan.md 148): agenda and choice come from it, so that this page need not read them. */
    report?: PositionDoc | null;
    /** This phone steers (`control-pace.ts`): it reads first, the others stand back. */
    steering: boolean;
    /** Room for the text of the song, too. */
    wide: boolean;
}>();
/** What the band of the monitor says for the service: the start of the event. */
const emit = defineEmits<{ info: [info: { eventStartMs: number | null }]; /** An own choice: this phone steers. */ tapped: [] }>();

const failure = ref<string | null>(null);
const eventsRead = ref(false);
const loaded = computed(() => eventsRead.value || !!events.value.length || failure.value !== null);
/**
 * The last visit found no events: a day without a service said "Wird geladen …" on every visit. Now that line waits a moment; that there is
 * nothing today the page only says once it has read it (the memory may be of yesterday, or a `429` holds the reading back).
 */
const quiet = ref(!!controlMemory.events && !controlMemory.events.length);
const quietTimer = setTimeout(() => (quiet.value = false), QUIET_MS);
onBeforeUnmount(() => clearTimeout(quietTimer));
const events = shallowRef<AgendaEvent[]>(controlMemory.events ?? []);
const chosenId = ref<number | null>(controlMemory.eventId);
const eventId = computed(() => props.eventId ?? chosenId.value);
const position = shallowRef<LivePosition | null>(null);
const stored = shallowRef<ControlDoc | undefined>(undefined);
/** The tap that is not confirmed by a reading yet; shown at once. */
const local = shallowRef<ControlDoc | null>(null);
const opened = ref<number | null>(null);
const allOpen = ref(false);
const notSaved = ref(false);

const event = computed(() => events.value.find((e) => e.eventId === eventId.value) ?? null);
const control = computed(() => local.value ?? stored.value);
const pick = computed<AgendaPick | null>(() => {
    const e = event.value;
    if (!e) return null;
    return pickEvent([e], { [e.eventId]: position.value }, Date.now()) ?? { event: e, position: position.value ?? undefined, phase: 'upcoming' };
});
const shown = computed(() => (pick.value ? songsheetPick(pick.value, control.value) : null));
const shownIndex = computed(() => (shown.value && event.value ? event.value.items.indexOf(shown.value.item) : -1));
/** How many lines the phone steps by: what the monitor shows of this event, else four (Plan.md 159). */
const lines = computed(() => {
    const sheet = props.report?.songsheet;
    return (sheet && sheet !== true && sheet.source === 'agenda' && sheet.eventId === eventId.value && sheet.lines) || MAX_SECTION_LINES;
});
/** Without a choice the screen shows part 1 (screens with "Nach Zeit blättern" are the exception, the page does not know the blocks). */
const activeSection = computed(() => {
    const s = shown.value;
    if (!s || shownIndex.value < 0) return null;
    return s.section ?? ((sheetOf(s.item)?.sections.length ?? 0) > 0 ? 0 : null);
});
const activePart = computed<PartRef | null>(() => {
    const s = shown.value;
    if (!s || activeSection.value === null) return null;
    return { itemIndex: shownIndex.value, section: pieceIndex(piecesOf(sheetOf(s.item), lines.value), { section: activeSection.value, line: s.line }) };
});
watch(shownIndex, () => (opened.value = null));
const toggle = (index: number) => (opened.value = opened.value === index ? null : index);

const hasSong = (e: AgendaEvent) => e.items.some((item, i) => i > 0 && item.song);
const time = (ms: number) => new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: props.timeZone }).format(ms);
const eventLabel = (e: AgendaEvent) => t.control.eventOption(time(e.startMs));

const songs = computed<SongEntry[]>(() =>
    (event.value?.items ?? []).flatMap((item, index) => {
        if (index < 1 || !item.song) return [];
        const sheet = sheetOf(item);
        return [{ index, title: item.title, key: sheet?.key ?? item.songDetails?.key, parts: piecesOf(sheet, lines.value) }];
    }),
);

/**
 * A long service got crowded (user, 2026-11-11): the song on the screen stands apart with its parts, the next one small below it, all
 * others in the list "Alle Lieder" – the played ones pale, but still to be tapped.
 */
const reached = computed(() => {
    if (shownIndex.value >= 0) return shownIndex.value;
    const p = pick.value;
    return p && p.phase !== 'upcoming' && p.position && p.position.index > 0 ? p.position.index : 1;
});
const current = computed(() => songs.value.find((s) => s.index === shownIndex.value) ?? null);
/** The text is read in the parts of the sheet: headings for every few lines would only disturb (Plan.md 159). */
const currentText = computed(() => {
    const item = current.value && event.value?.items[current.value.index];
    return item ? readingParts(sheetOf(item), lines.value) : [];
});
const readingPart = computed(() => (activeSection.value === null ? null : pieceIndex(currentText.value, { section: activeSection.value, line: shown.value?.line })));
/** Fewer lines than four: one button per part. */
const grouped = computed(() => lines.value < MAX_SECTION_LINES);
/** The text of the song between the title and the parts, where there is room and there is one. */
const showText = computed(() => props.wide && !!current.value?.parts.length);
const upNext = computed(() => songAfter(songs.value, current.value, reached.value));
const played = (index: number) => index < reached.value;

/** A second of its own, so that the clock of the plan runs between the readings. */
const tick = ref(Date.now());
const ticker = setInterval(() => (tick.value = Date.now()), 1000);
onBeforeUnmount(() => clearInterval(ticker));

/** Where the plan stands (user, 2026-11-11): the point that runs with its time left and the next one – as the block "Ablauf" sees it. */
const plan = computed(() => {
    const p = pick.value;
    if (!p) return null;
    const display = agendaDisplay(p, tick.value);
    if (!display) return { over: true as const };
    return {
        over: false as const,
        soon: display.kind === 'soon',
        title: display.title,
        clock: display.countdownSeconds === null ? null : clockText(display.countdownSeconds),
        late: (display.countdownSeconds ?? 0) < 0,
        next: display.next,
    };
});
watch(
    () => event.value?.startMs ?? null,
    (eventStartMs) => emit('info', { eventStartMs }),
    { immediate: true },
);

/**
 * No tap once the event is over or no song is left: after "– Ende –" a stray tap brought a song back to the TV (user, 2026-11-11). The
 * screen ignores such taps as well (`songsheetPick`).
 */
const stepping = computed(() => !!event.value && !!pick.value && !(plan.value?.over ?? false) && songsLeft(pick.value));
/** "Vor" and "Zurück" stay within the song (Plan.md 124): the next song comes by "Danach" or with the agenda. */
const previous = computed(() => (stepping.value ? stayInSong(event.value!, activePart.value, -1, lines.value) : null));
const following = computed(() => (stepping.value ? stayInSong(event.value!, activePart.value, 1, lines.value) : null));
const atEnd = computed(() => stepping.value && !!activePart.value && !following.value);
const forwardHint = computed(() => (following.value ? partName(event.value!, following.value, lines.value) : ''));
/** A presenter steps like "Zurück" and "Vor" (Plan.md 124 A). */
const presenter = usePresenterKeys((by) => {
    const target = by === 1 ? following.value : previous.value;
    if (target && !props.reading) void choose(target);
});

function preselected(list: AgendaEvent[]): AgendaEvent {
    const now = Date.now();
    return list.find((e) => e.startMs <= now && now <= e.endMs) ?? list.find((e) => e.startMs > now) ?? list[list.length - 1]!;
}

/** What the screen reports of the event shown here; `null` – nothing, this page reads itself. */
const reported = computed(() => {
    const r = props.report;
    const sheet = r?.songsheet;
    if (!r || r.live === undefined || r.choice === undefined || !sheet || sheet === true || sheet.source !== 'agenda' || sheet.eventId !== eventId.value) return null;
    return { live: r.live, choice: r.choice };
});
/** The own reading knew more than the screen reported – it is off or slow. Until it has caught up this page reads itself. */
const behind = ref(false);
const followed = computed(() => (behind.value ? null : reported.value));
/** The clock of this device against the server, from the own readings: that of the screen would be wrong here. */
let offsetMs = 0;

function takeStored(control: ControlDoc | undefined): void {
    stored.value = control;
    // The reading has caught up with the tap: the stored choice counts again.
    if (local.value && control && Date.parse(control.at) >= Date.parse(local.value.at)) local.value = null;
}

function takeReport(): void {
    const r = followed.value;
    if (!r) return;
    position.value = r.live && { ...r.live, offsetMs };
    takeStored(r.choice ?? undefined);
}

/** Whether the screen has not yet seen what was just read. A reset of the live agenda it keeps on purpose, so that is none. */
function isBehind(pos: LivePosition | null, control: ControlDoc | undefined): boolean {
    const r = reported.value;
    if (!r) return false;
    if (control && !(r.choice && Date.parse(r.choice.at) >= Date.parse(control.at))) return true;
    if (!pos?.set) return false;
    return !r.live?.set || r.live.index !== pos.index || r.live.switchMs !== pos.switchMs || r.live.addSeconds !== pos.addSeconds;
}

/** The events of today with their songs, once; where that failed, again after a while – it takes many requests. */
let eventsReading: Promise<void> | null = null;
let eventsFailed: { error: unknown; at: number } | null = null;
async function readEvents(): Promise<void> {
    const calendarIds = (await fetchCalendars()).map((c) => c.id);
    const { from, to } = appointmentWindow(new Date(), props.timeZone, 1);
    const read = (await churchToolsPlayerData.agendaEvents(calendarIds, from, to, props.timeZone, { sheets: true, stillAt: new Date(Date.now() - POLL_AFTER_MS) })).filter(hasSong).sort((a, b) => a.startMs - b.startMs);
    eventsRead.value = true;
    events.value = read;
    // An event chosen on the last visit stays chosen while it is still there.
    if (!read.some((e) => e.eventId === chosenId.value)) chosenId.value = read.length ? preselected(read).eventId : null;
    controlMemory.events = read;
}

async function refresh(): Promise<void> {
    if (!eventsRead.value) {
        if (!eventsFailed || Date.now() - eventsFailed.at >= CHECK_MS) {
            eventsFailed = null;
            await (eventsReading ??= readEvents()
                .catch((error: unknown) => void (eventsFailed = { error, at: Date.now() }))
                .finally(() => (eventsReading = null)));
        }
        // What the last visit knew still serves; a `429` holds back all the same.
        if (eventsFailed && (!event.value || httpStatus((eventsFailed as { error: unknown }).error) === 429)) {
            const { error } = eventsFailed as { error: unknown };
            // The limit is waited for once, by the pace of the page; after it the events are read again at once.
            if (httpStatus(error) === 429) eventsFailed = null;
            throw error;
        }
    }
    const id = eventId.value;
    const repository = props.repository;
    // Long before and after the service nobody switches, and the screens do not ask either.
    if (id === null || !repository || !event.value || !pollableEvents([event.value], Date.now()).length) return;
    const [pos, controls] = await Promise.all([churchToolsPlayerData.agendaPosition(id), repository.readControls()]);
    // Another event was chosen while the reading ran.
    if (id !== eventId.value) return;
    if (pos) offsetMs = pos.offsetMs;
    behind.value = isBehind(pos, controls[id]);
    if (followed.value) {
        takeReport();
        return;
    }
    position.value = pos;
    takeStored(controls[id]);
}

const poll = usePoll({
    read: refresh,
    delay: () => directDelay(!!followed.value, props.steering),
    steering: () => props.steering,
    done: () => (failure.value = null),
    failed: (e) => (failure.value = failureReason(e)),
});
watch(() => props.report, takeReport, { immediate: true });
// The screen begins or stops to report, or this phone begins to steer: the pace changes.
watch([() => !!reported.value, () => props.steering], () => poll.schedule());

async function choose(part: PartRef): Promise<void> {
    const e = event.value;
    const item = e?.items[part.itemIndex];
    const repository = props.repository;
    if (!e || !item || !repository) return;
    const from = piecesOf(sheetOf(item), lines.value)[part.section]?.from ?? { section: part.section, line: 0 };
    const doc: ControlDoc = { eventId: e.eventId, itemIndex: part.itemIndex, section: from.section, at: new Date().toISOString() };
    if (from.line > 0) doc.line = from.line;
    if (lines.value !== MAX_SECTION_LINES) doc.lines = lines.value;
    if (item.arrangementId !== undefined) doc.arrangementId = item.arrangementId;
    if (props.author) doc.by = props.author;
    notSaved.value = false;
    local.value = doc;
    emit('tapped');
    try {
        await repository.writeControl(doc);
    } catch (error) {
        console.warn('Die Wahl konnte nicht gespeichert werden:', error);
        noteLimit(error);
        // A later tap is on its way: what became of this one no longer matters.
        if (local.value !== doc) return;
        local.value = null;
        notSaved.value = true;
    }
}

/** "Danach" chooses the first part of the song that follows. */
function chooseNext(): void {
    const song = upNext.value;
    const section = song ? firstSection(song.parts) : null;
    if (song && section !== null) void choose({ itemIndex: song.index, section });
}

watch(chosenId, (id) => (controlMemory.eventId = id));
watch(eventId, async () => {
    local.value = null;
    stored.value = undefined;
    position.value = null;
    opened.value = null;
    behind.value = false;
    takeReport();
    await poll.now();
});
// The repository comes after the first frame: read once it is there.
watch(
    () => props.repository,
    (repository) => repository && void poll.now(),
);

onMounted(() => void poll.now());
</script>

<template>
    <div class="service" data-testid="control-service">
        <template v-if="!loaded">
            <p v-if="!quiet" class="note">{{ t.control.loading }}</p>
        </template>
        <p v-else-if="failure && !event" class="note" role="alert">{{ failure }}</p>
        <p v-else-if="!events.length" class="note">{{ t.control.noEvents }}</p>
        <p v-else-if="!event" class="note" data-testid="control-gone">{{ t.control.eventGone }}</p>
        <template v-else>
            <select v-if="!reading && props.eventId === undefined && events.length > 1" v-model="chosenId" class="event" :aria-label="t.control.eventLabel">
                <option v-for="e in events" :key="e.eventId" :value="e.eventId">{{ eventLabel(e) }}</option>
            </select>
            <div v-if="!reading && showPlan && plan" class="plan control-card" data-testid="control-plan">
                <template v-if="plan.over">{{ t.control.planOver }}</template>
                <template v-else>
                    <div class="plan-now">
                        <span class="plan-label">{{ plan.soon ? t.control.planSoon : t.control.planNow }}</span>
                        <span class="plan-title">{{ plan.title }}</span>
                        <span v-if="plan.clock" class="plan-clock" :class="{ late: plan.late }">{{ plan.clock }}</span>
                    </div>
                    <div v-if="plan.next" class="plan-next">
                        <span class="plan-label">{{ t.control.planNext }}</span>
                        <span>{{ plan.next }}</span>
                    </div>
                </template>
            </div>
            <p v-if="!reading && plan && !plan.over && !stepping" class="locked control-card" data-testid="control-locked">{{ t.control.noSongsLeft }}</p>
            <p v-if="failure" class="warn" role="alert">{{ failure }}</p>
            <p v-if="notSaved" class="warn" role="alert">{{ t.control.notSaved }}</p>
            <ControlReader
                v-if="reading"
                :title="current?.title ?? null"
                :song-key="current?.key"
                :parts="currentText"
                :active="current ? readingPart : null"
                class="reader"
            />
            <div v-else class="steer" :class="{ 'with-text': showText }">
                <div v-if="current" class="current song-box" data-testid="control-current">
                    <ControlSongCard
                        :title="current.title"
                        :song-key="current.key"
                        :parts="current.parts"
                        :grouped="grouped"
                        :active="activePart?.itemIndex === current.index ? activePart.section : null"
                        :disabled="!stepping"
                        @choose="(n) => choose({ itemIndex: current!.index, section: n })"
                    >
                        <!-- Loaded anyway, so it costs no request (Plan.md 148). -->
                        <template v-if="showText" #text>
                            <ControlReader below :title="current.title" :parts="currentText" :active="readingPart" class="song-text" />
                        </template>
                        <template v-if="atEnd" #foot>
                            <p class="note small" data-testid="control-end">{{ t.control.stepEnd }}</p>
                        </template>
                    </ControlSongCard>
                </div>
                <button v-if="upNext" type="button" class="after" :disabled="!stepping || firstSection(upNext.parts) === null" data-testid="control-after" @click="chooseNext">
                    <span><span class="after-label">{{ t.control.after }}</span> · {{ upNext.title }}</span><span class="after-pill">{{ t.control.afterGo }}</span>
                </button>
                <section v-if="songs.length > 1" class="all control-card" data-testid="control-all">
                    <button type="button" class="all-toggle" :aria-expanded="allOpen" @click="allOpen = !allOpen">
                        <span>{{ t.control.allSongs(songs.length) }}</span>
                        <Icon class="fold" name="chevron-down" :size="20" />
                    </button>
                    <ul v-if="allOpen" class="all-list">
                        <ControlSong
                            v-for="song in songs"
                            :key="song.index"
                            :title="song.title"
                            :grouped="grouped"
                            :song-key="song.key"
                            :parts="song.parts"
                            :open="opened === song.index"
                            :active="activePart?.itemIndex === song.index ? activePart.section : null"
                            :shown="song.index === current?.index"
                            :played="played(song.index) && song.index !== current?.index"
                            :disabled="!stepping"
                            @toggle="toggle(song.index)"
                            @choose="(n) => choose({ itemIndex: song.index, section: n })"
                        />
                    </ul>
                </section>
                <p v-if="presenter" class="note" data-testid="control-presenter">{{ t.control.presenterDetected }}</p>
                <!-- In the fixed zone below the middle of the page (Plan.md 135 A). -->
                <Teleport defer to="#control-bar">
                    <ControlBar :back-disabled="!previous" :forward-disabled="!following" :hint="forwardHint" @back="previous && choose(previous)" @forward="following && choose(following)" />
                </Teleport>
            </div>
        </template>
    </div>
</template>

<style scoped>
/* The page's middle is a column: the song takes what is left and rolls inside, everything else stands. */
.service {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.service > *,
.steer > * {
    flex: none;
    min-width: 0;
}
.service > .reader,
.service > .steer {
    flex: 1 1 0;
}
.steer {
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.steer > .current {
    flex: 1 1 0;
    /* The card takes what is left, but is never squeezed to nothing: the parts stay in view, the middle rolls before they vanish. */
    min-height: 9rem;
    display: flex;
    flex-direction: column;
}
p {
    margin: 0;
}
.note {
    color: var(--c-muted);
}
/* The line under the parts: one line, quiet. */
.note.small {
    flex: none;
    font-size: 0.85rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.warn {
    padding: 10px 12px;
    border-radius: 8px;
    background: #4a2020;
}
.locked {
    font-weight: 600;
}
/* Where the plan stands: the running point big with its time, the next one below. */
.plan-now,
.plan-next {
    display: flex;
    align-items: baseline;
    gap: 8px;
}
.plan-next {
    margin-top: 4px;
    opacity: 0.75;
}
.plan-label {
    flex: none;
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.7;
}
.plan-title {
    flex: 1;
    min-width: 0;
    font-size: 1.25rem;
    font-weight: 600;
}
.plan-clock {
    flex: none;
    font-size: 1.25rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.plan-clock.late {
    color: #f87171;
}
.event {
    min-height: 56px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid var(--c-line);
    background: var(--c-card);
    color: inherit;
    font-size: 1.1rem;
}
button {
    border: 1px solid var(--c-line);
    border-radius: 8px;
    background: var(--c-card);
    color: inherit;
    font: inherit;
    cursor: pointer;
}
button:disabled {
    opacity: 0.4;
}
/* The next song, a flat row at the foot of the middle (Plan.md 137 B): it is not the song on the screen, but one tap away. */
.after {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 52px;
    padding: 0 16px;
    border: 0;
    border-radius: 12px;
    background: var(--c-band);
    font-size: 16px;
    text-align: left;
}
.after > :first-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.after-label {
    color: var(--c-faint);
}
/* A word in a frame instead of "›", like "Ändern" in the band (user, 2026-11-27); the whole row stays the target. */
.after-pill {
    flex: none;
    display: inline-flex;
    align-items: center;
    height: 30px;
    padding: 0 12px;
    border: 1px solid var(--c-line-strong);
    border-radius: 999px;
    color: var(--c-text-soft);
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
}
/* A fold one sees as such: the arrow on the right turns when it opens (user, 2026-11-26). */
.all {
    padding: 0 12px;
}
.all-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    min-height: 48px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--c-muted);
}
.all-toggle[aria-expanded='true'] .fold {
    transform: rotate(180deg);
}
.fold {
    flex: none;
    transition: transform 0.15s;
}
@media (prefers-reduced-motion: reduce) {
    .fold {
        transition: none;
    }
}
.all-list {
    list-style: none;
    margin: 0;
    padding: 0 0 12px;
    display: grid;
    gap: 8px;
    /* Only this list rolls, so the page does not. */
    max-height: 45dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
}
</style>
