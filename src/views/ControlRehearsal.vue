<script setup lang="ts">
/**
 * The song of the rehearsal on the phone page (Plan.md 121, "Proben", 135 C, D): the musicians search a song of the song database in a sheet
 * from above, choose its arrangement and tap its parts. A tap writes the rehearsal choice into the category `steuerung` – one for all rehearsal screens,
 * independent of any event. What another musician chose later is read every few seconds and shown here too. The steps are the pieces with
 * as many lines as the monitor shows (Plan.md 159).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { stepSection, type RehearsalDoc } from '../agenda/control';
import { MAX_SECTION_LINES, REHEARSAL_MAX_AGE_MS, pieceIndex, piecesOf, readingParts, type SheetPlace, type SongSheet } from '../agenda/songsheet';
import { fetchSong, searchSongs, type SongArrangementResponse, type SongResponse } from '../ct/api';
import { t } from '../i18n/designer';
import { loadArrangementSheet } from '../player/data';
import type { ScreenRepository } from '../store/screen-repository';
import Icon from '../designer/Icon.vue';
import ControlBar from './ControlBar.vue';
import ControlReader from './ControlReader.vue';
import ControlSheet from './ControlSheet.vue';
import ControlSongCard from './ControlSongCard.vue';
import { arrangementLabels } from './arrangement-labels';
import { directDelay, noteLimit, usePoll } from './control-pace';
import { sectionName } from './song-steps';
import { usePresenterKeys } from '../player/presenter-keys';

const props = defineProps<{
    repository: ScreenRepository;
    author: string;
    /** The reading mode: the sheet alone, nothing that switches the screen. */
    reading: boolean;
    /** The choice as the monitor reports it (Plan.md 148), `null` = none; missing – it does not, this page reads itself. */
    report?: RehearsalDoc | null;
    /** This phone steers (`control-pace.ts`): it reads first, the others stand back. */
    steering: boolean;
    /** Room for the text of the song, too. */
    wide: boolean;
    /** How many lines the monitor shows of a part (Plan.md 159); missing = four. */
    lines?: number;
}>();
/** An own choice: this phone steers. */
const emit = defineEmits<{ tapped: [] }>();

const SEARCH_MS = 300;
const MIN_QUERY = 2;

const query = ref('');
const results = shallowRef<SongResponse[]>([]);
const searching = ref(false);
/** Whether `results` answers the current query – "Kein Lied gefunden." shows only then. */
const searched = ref(false);
const song = shallowRef<SongResponse | null>(null);
const arrangementId = ref<number | null>(null);
const sheet = shallowRef<SongSheet | null>(null);
const sheetLoading = ref(false);
/** The chosen place in the parts of the sheet – not a step, so that it holds when the number of lines changes. */
const place = shallowRef<SheetPlace | null>(null);
const notSaved = ref(false);
const failure = ref<string | null>(null);
/** The `at` (ms) of the latest choice this page showed or wrote; only a younger one of another musician is taken over. */
let appliedAt = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;
let searchRun = 0;
let loadRun = 0;

/** Search, then play (user, 2026-11-13): the search is a sheet of its own, so the song and its parts keep the whole page. */
const searchOpen = ref(false);
const searchInput = useTemplateRef<HTMLInputElement>('searchInput');

async function openSearch(): Promise<void> {
    searchOpen.value = true;
    await nextTick();
    searchInput.value?.focus();
}

function closeSearch(): void {
    searchOpen.value = false;
    query.value = '';
    results.value = [];
}

const arrangements = computed(() => (song.value?.arrangements ?? []).filter((a): a is SongArrangementResponse & { id: number } => typeof a.id === 'number'));
const lineCount = computed(() => props.lines ?? MAX_SECTION_LINES);
const pieces = computed(() => piecesOf(sheet.value, lineCount.value));
/** The text to read along, and the part of it that runs. */
const text = computed(() => readingParts(sheet.value, lineCount.value));
const readingPart = computed(() => (place.value ? pieceIndex(text.value, place.value) : null));
const active = computed(() => (place.value && pieces.value.length ? pieceIndex(pieces.value, place.value) : null));
const previous = computed(() => (sheet.value ? stepSection(sheet.value, active.value, -1, lineCount.value) : null));
const following = computed(() => (sheet.value ? stepSection(sheet.value, active.value, 1, lineCount.value) : null));
/** A presenter steps like "Zurück" and "Weiter" (Plan.md 124 A) – once a sheet is there; in the search field the keys type. */
const presenter = usePresenterKeys((by) => {
    if (props.reading || !sheet.value || sheetLoading.value) return;
    const target = by === 1 ? following.value : previous.value;
    if (target !== null) void choose(target);
});

const forwardHint = computed(() => (following.value === null || !sheet.value ? '' : sectionName(pieces.value[following.value], following.value)));
/** At the last part "Vor" stays (Plan.md 124): the song changes by the search. */
const atEnd = computed(() => !!sheet.value && place.value !== null && following.value === null);

/** The text of the song between the title and the parts, where there is room and there is one. */
const showText = computed(() => props.wide && !!sheet.value?.sections.length);
const labels = computed(() => arrangementLabels(arrangements.value, t.control.arrangement));

/**
 * Shows an arrangement. `start` – the musician picked it here: the screens show it at once, from its first part (user, 2026-11-13);
 * without a readable sheet part 0 is written all the same, so the screens leave the song before.
 */
async function showArrangement(id: number | null, at: SheetPlace | null, start = false): Promise<void> {
    const run = ++loadRun;
    // A pick of this page beats a choice of another musician that comes in while the sheet loads.
    if (start) appliedAt = Date.now();
    arrangementId.value = id;
    place.value = at;
    sheet.value = null;
    const chosen = arrangements.value.find((a) => a.id === id);
    if (!chosen) return;
    sheetLoading.value = true;
    let loaded: SongSheet | null = null;
    try {
        loaded = await loadArrangementSheet(chosen).catch(() => null);
        if (run === loadRun) sheet.value = loaded;
    } finally {
        if (run === loadRun) sheetLoading.value = false;
    }
    if (start && run === loadRun) await choose(stepSection(loaded, null, 1, lineCount.value) ?? 0);
}

function pickSong(found: SongResponse): void {
    song.value = found;
    closeSearch();
    const list = (found.arrangements ?? []).filter((a) => typeof a.id === 'number');
    void showArrangement((list.find((a) => a.isDefault) ?? list[0])?.id ?? null, null, true);
}

watch(query, (text) => {
    clearTimeout(searchTimer);
    const run = ++searchRun;
    const trimmed = text.trim();
    searched.value = false;
    if (trimmed.length < MIN_QUERY) {
        results.value = [];
        searching.value = false;
        return;
    }
    searching.value = true;
    searchTimer = setTimeout(async () => {
        try {
            const found = await searchSongs(trimmed);
            if (run !== searchRun) return;
            results.value = found.filter((s) => typeof s.id === 'number');
            searched.value = true;
            failure.value = null;
        } catch (e) {
            if (run === searchRun) failure.value = t.control.failed(e instanceof Error ? e.message : null);
        } finally {
            if (run === searchRun) searching.value = false;
        }
    }, SEARCH_MS);
});

async function choose(n: number): Promise<void> {
    if (!song.value?.id || arrangementId.value === null) return;
    const from = pieces.value[n]?.from ?? { section: n, line: 0 };
    place.value = from;
    const doc: RehearsalDoc = {
        kind: 'rehearsal',
        songId: song.value.id,
        arrangementId: arrangementId.value,
        section: from.section,
        at: new Date().toISOString(),
    };
    if (from.line > 0) doc.line = from.line;
    if (lineCount.value !== MAX_SECTION_LINES) doc.lines = lineCount.value;
    if (props.author) doc.by = props.author;
    appliedAt = Date.parse(doc.at);
    notSaved.value = false;
    emit('tapped');
    try {
        await props.repository.writeRehearsal(doc);
    } catch (error) {
        console.warn('Die Wahl konnte nicht gespeichert werden:', error);
        noteLimit(error);
        notSaved.value = true;
    }
}

/** Back to the search, without a song: what "Lied beenden" leaves on this page. */
function clearSong(): void {
    ++loadRun;
    song.value = null;
    arrangementId.value = null;
    sheet.value = null;
    sheetLoading.value = false;
    place.value = null;
    closeSearch();
}

/** "Lied beenden" (user, 2026-11-13): the screens show the QR code again, every phone page the search. */
async function endSong(): Promise<void> {
    clearSong();
    const doc: RehearsalDoc = { kind: 'rehearsal', songId: 0, arrangementId: 0, section: 0, at: new Date().toISOString(), ended: true };
    if (props.author) doc.by = props.author;
    appliedAt = Date.parse(doc.at);
    notSaved.value = false;
    emit('tapped');
    try {
        await props.repository.writeRehearsal(doc);
    } catch (error) {
        console.warn('Die Wahl konnte nicht gespeichert werden:', error);
        noteLimit(error);
        notSaved.value = true;
    }
}

/** Takes over what another musician chose later than this page knows. */
async function adopt(doc: RehearsalDoc): Promise<void> {
    const before = appliedAt;
    const at = Date.parse(doc.at);
    appliedAt = at;
    if (doc.ended) {
        // Whoever is typing a search keeps it.
        if (!query.value.trim()) clearSong();
        else song.value = null;
        return;
    }
    // Another part of the same sheet: nothing to load, and the text of the song stays where it is.
    if (song.value?.id === doc.songId && arrangementId.value === doc.arrangementId && (sheet.value || sheetLoading.value)) {
        place.value = { section: doc.section, line: doc.line };
        return;
    }
    if (song.value?.id !== doc.songId) {
        // Whoever is typing a search keeps it open; the song of the other musician shows once it is closed.
        try {
            const found = await fetchSong(doc.songId);
            // A younger choice came meanwhile.
            if (appliedAt !== at) return;
            song.value = found;
        } catch (error) {
            // The next reading tries again.
            if (appliedAt === at) appliedAt = before;
            throw error;
        }
    }
    await showArrangement(doc.arrangementId, { section: doc.section, line: doc.line });
}

/** Takes over what another musician chose later. A choice older than the screens keep it is none here either: the page shows what the screens show (user, 2026-11-13). */
async function take(doc: RehearsalDoc | null): Promise<void> {
    if (doc && Date.parse(doc.at) > appliedAt && Date.now() - Date.parse(doc.at) <= REHEARSAL_MAX_AGE_MS) {
        await adopt(doc);
        failure.value = null;
    }
}

/** The own reading knew a younger choice than the screen reported – it is off or slow. Until it has caught up this page reads itself. */
const behind = ref(false);
async function refresh(): Promise<void> {
    const doc = await props.repository.readRehearsal();
    behind.value = props.report !== undefined && !!doc && !(props.report && Date.parse(props.report.at) >= Date.parse(doc.at));
    await take(doc);
}

const done = () => (failure.value = null);
const failed = (e: unknown) => (failure.value = t.control.failed(e instanceof Error ? e.message : null));
const poll = usePoll({
    read: refresh,
    delay: () => directDelay(props.report !== undefined && !behind.value, props.steering),
    steering: () => props.steering,
    done,
    failed,
});
watch(
    () => props.report,
    (doc) => void take(doc ?? null).catch((e: unknown) => !noteLimit(e) && failed(e)),
    { immediate: true },
);
// The screen begins or stops to report, or this phone begins to steer: the pace changes.
watch([() => props.report !== undefined, () => props.steering], () => poll.schedule());

onMounted(() => void poll.now());

onBeforeUnmount(() => {
    clearTimeout(searchTimer);
});
</script>

<template>
    <div class="rehearsal" data-testid="control-rehearsal">
        <p v-if="failure" class="warn" role="alert">{{ failure }}</p>
        <p v-if="notSaved" class="warn" role="alert">{{ t.control.notSaved }}</p>
        <template v-if="reading">
            <p v-if="sheetLoading" class="note">{{ t.control.rehearsalLoading }}</p>
            <ControlReader v-else :title="song ? (song.name ?? '') : null" :song-key="sheet?.key" :parts="text" :active="readingPart" class="reader" />
        </template>
        <template v-else>
            <ControlSheet v-if="searchOpen" top :title="t.control.chooseSong" @close="closeSearch">
                <template #fixed>
                    <input ref="searchInput" v-model="query" type="search" class="search" :placeholder="t.control.search" :aria-label="t.control.search" data-testid="rehearsal-search">
                </template>
                <p v-if="searching" class="note">{{ t.control.searching }}</p>
                <p v-else-if="searched && !results.length" class="note" data-testid="rehearsal-none">
                    {{ t.control.noSong }}
                </p>
                <!-- Rolling the finds puts the keyboard away, so the list gets the whole window. -->
                <ul v-if="results.length" class="results" data-testid="rehearsal-results" @touchmove.passive="searchInput?.blur()">
                    <li v-for="found in results" :key="found.id!">
                        <button type="button" @click="pickSong(found)">
                            {{ found.name }}
                        </button>
                    </li>
                </ul>
                <!-- A rare step, so quiet: text only, at the foot of the sheet (user, 2026-11-27). -->
                <template v-if="song" #foot>
                    <button type="button" class="end" data-testid="rehearsal-end" @click="endSong">
                        {{ t.control.endSong }}
                    </button>
                </template>
            </ControlSheet>
            <div v-if="song" class="steer" :class="{ 'with-text': showText }">
                <div class="song song-box" :class="{ fill: !!sheet }" data-testid="rehearsal-song">
                    <ControlSongCard :title="song.name ?? ''" :song-key="sheet?.key" :parts="pieces" :grouped="lineCount < MAX_SECTION_LINES" :active="active" :disabled="false" :hide-parts="!sheet" @choose="choose">
                        <template #action>
                            <button type="button" class="pick" data-testid="rehearsal-other" @click="openSearch"><Icon name="search" :size="20" />{{ t.control.changeSong }}</button>
                        </template>
                        <template v-if="arrangements.length > 1" #sub>
                            <div class="arrangements" role="group" :aria-label="t.control.arrangement">
                                <button v-for="(a, i) in arrangements" :key="a.id" type="button" class="pill" :class="{ chosen: a.id === arrangementId }" :aria-pressed="a.id === arrangementId" @click="showArrangement(a.id, null, true)">
                                    <span class="pill-name">{{ labels[i]!.name }}</span><span v-if="labels[i]!.key" class="pill-key">&nbsp;· {{ labels[i]!.key }}</span>
                                </button>
                            </div>
                        </template>
                        <!-- Loaded anyway, so it costs no request (Plan.md 148). -->
                        <template v-if="showText" #text>
                            <ControlReader below :title="song.name ?? ''" :parts="text" :active="readingPart" class="song-text" />
                        </template>
                        <template v-if="atEnd && sheet && !sheetLoading" #foot>
                            <!-- At the last part "Lied beenden" stands in sight, a word in a frame like "Ändern" in the band (user, 2026-11-27); the sheet of the search keeps it for the middle of a song. -->
                            <div class="last-row">
                                <p class="note small" data-testid="rehearsal-end-note">{{ t.control.stepEndRehearsal }}</p>
                                <button type="button" class="end-pill" data-testid="rehearsal-end-last" @click="endSong"><span class="end-frame">{{ t.control.endSong }}</span></button>
                            </div>
                        </template>
                    </ControlSongCard>
                </div>
                <p v-if="sheetLoading" class="note">{{ t.control.rehearsalLoading }}</p>
                <template v-else-if="sheet">
                    <!-- In the fixed zone below the middle of the page (Plan.md 135 A). -->
                    <Teleport defer to="#control-bar">
                        <ControlBar :back-disabled="previous === null" :forward-disabled="following === null" :hint="forwardHint" @back="previous !== null && choose(previous)" @forward="following !== null && choose(following)" />
                    </Teleport>
                    <p v-if="presenter" class="note" data-testid="rehearsal-presenter">{{ t.control.presenterDetected }}</p>
                </template>
                <p v-else class="note" data-testid="rehearsal-nosheet">
                    {{ t.control.noRehearsalSheet }}
                </p>
            </div>
            <section v-else class="control-card none">
                <p class="note">{{ t.control.rehearsalNone }}</p>
                <button type="button" class="pick" data-testid="rehearsal-other" @click="openSearch"><Icon name="search" :size="20" />{{ t.control.chooseSong }}</button>
            </section>
        </template>
    </div>
</template>

<style scoped>
/* The middle is a column: the parts take what is left and roll inside, everything else stands. */
.rehearsal {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
}
.rehearsal > *,
.steer > * {
    flex: none;
    min-width: 0;
}
.rehearsal > .steer {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
}
/* The card takes what is left; it may shrink, but not to nothing – the parts must stay in view, the middle rolls before they vanish (user, 2026-11-27). */
.rehearsal > .reader {
    flex: 1 1 0;
}
.steer > .song {
    display: flex;
    flex-direction: column;
}
.steer > .song.fill {
    flex: 1 1 0;
    min-height: 9rem;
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
.last-row {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
}
.last-row .note {
    flex: 1 1 auto;
    min-width: 0;
}
/* 44 px to tap, a 30 px frame to see; the target reaches over the row, so the row costs the parts no more height than the line of text did. */
.end-pill {
    flex: none;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin: -12px 0;
    padding: 0;
    border: 0;
    background: none;
    text-align: center;
}
.end-frame {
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
.warn {
    padding: 10px 12px;
    border-radius: 8px;
    background: #4a2020;
}
.none {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}
.end {
    justify-self: center;
    min-height: 44px;
    padding: 0 16px;
    border: 0;
    background: none;
    color: var(--c-muted);
    font: inherit;
    font-size: 0.95rem;
    text-align: center;
    text-decoration: underline;
    cursor: pointer;
}
.search {
    flex: none;
    box-sizing: border-box;
    width: 100%;
    min-height: 52px;
    padding: 0 14px;
    border: 1px solid var(--c-line);
    border-radius: 10px;
    background: var(--c-ground);
    color: var(--c-text);
    font: inherit;
}
.search:focus {
    outline: none;
    border-color: var(--c-line-strong);
}
button {
    min-height: 56px;
    padding: 8px 14px;
    border: 1px solid var(--c-line);
    border-radius: 8px;
    background: var(--c-card);
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
}
/* Flat (Plan.md 137 B), 44 px high, in the head of the song card. In words: the magnifier alone did not say that it leads to the next song (user, 2026-12-30). */
.pick {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 12px;
    background: var(--c-band);
    font-size: 0.95rem;
    text-align: center;
    white-space: nowrap;
}
.arrangements {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
/* A long name of its own stops at half the row with "…", so one pill never takes a row alone (user, 2026-11-27). */
.pill {
    display: inline-flex;
    max-width: calc(50% - 4px);
    white-space: nowrap;
    min-height: 32px;
    padding: 3px 11px;
    border-radius: 999px;
    background: transparent;
    font-size: 0.8em;
    color: var(--c-muted);
}
/* Only the name is cut; the key stays whole – it is what the musicians look for. */
.pill-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}
.pill-key {
    flex: none;
}
.pill.chosen {
    border-color: var(--c-text-soft);
    color: inherit;
    font-weight: 600;
}
.results {
    list-style: none;
    margin: 0;
    padding: 0;
}
.results button {
    width: 100%;
    border: none;
    border-bottom: 1px solid var(--c-raised);
    border-radius: 0;
    background: transparent;
}
</style>
