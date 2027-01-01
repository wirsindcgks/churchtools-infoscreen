<script setup lang="ts">
/**
 * The phone page of the musicians (Plan.md 121 E2, 135): they steer the monitor in front of them. At the top the head names the monitor (the name
 * switches it where there are several) and the band below it says what it shows (from the position the screen reports into `status`), in the middle the song with its parts or the slides, below "Zurück"
 * and "Vor". Without a screen released for rehearsals or the click steering the page shows the song of the service alone. "Probe starten"
 * opens a sheet from below; a running rehearsal is extended and ended in a sheet opened from the band (Plan.md 137 A).
 * Built for a dark stage, thumbs and a narrow screen.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { failureReason } from '../designer/failure-reason';
import type { RehearsalCatalogDoc } from '../agenda/control';
import { useRouter } from 'vue-router';
import { fetchTimeZone } from '../ct/api';
import { currentPerson, displayName } from '../ct/client';
import { whenWords } from '../designer/alert-time';
import Icon from '../designer/Icon.vue';
import { t } from '../i18n/designer';
import { hasSlides, type PositionDoc } from '../model/position';
import { wallTime } from '../player/banner';
import { getRepository } from '../store/backend';
import type { ScreenRepository } from '../store/screen-repository';
import ControlMonitorCard from './ControlMonitorCard.vue';
import ControlRehearsal from './ControlRehearsal.vue';
import ControlRehearsalSheet from './ControlRehearsalSheet.vue';
import ControlService from './ControlService.vue';
import ControlSlides from './ControlSlides.vue';
import { movedSlide, pollDelay, sendClick } from './click-steering';
import { leaveControl } from './control-back';
import './control-card.css';
import './control-wide.css';
import { controlMemory } from './control-memory';
import { isSteering, limitLeft, usePoll } from './control-pace';
import { monitorList, monitorState, pickMonitor, rehearsalWithoutSheet, type Monitor } from './monitor-state';
import { useRehearsalControl } from './useRehearsalControl';
import { useRunningAgenda } from './useRunningAgenda';
import { readLight, readReading, writeLight, writeReading } from './reader-scale';
import { useWakeLock } from './useWakeLock';
import { useWide } from './useWide';

// On stage the phone must not lock while the page is open (user, 2026-11-13).
useWakeLock();
/**
 * The page lies fixed over the whole window, above the bar of ChurchTools and the app banner of the iPad (Plan.md 135, Befunde G55 and
 * G57): nothing of the host stays to hide or to scroll. While it is open the page behind must not scroll either; the old values come back
 * on leaving.
 */
let scrollLocked: { el: HTMLElement; overflow: string; background: string }[] = [];
onMounted(() => {
    scrollLocked = [document.documentElement, document.body].map((el) => ({ el, overflow: el.style.overflow, background: el.style.backgroundColor }));
    // Dark behind it as well: the keyboard of iOS shifts the window and showed the white page of ChurchTools below the sheet (user, 2026-11-27).
    for (const { el } of scrollLocked) Object.assign(el.style, { overflow: 'hidden', backgroundColor: ground() });
});
/** The ground behind the page as well: dark, or white while reading light (Plan.md 139 C). */
const ground = () => (lightOn.value ? '#ffffff' : '#101114');
onBeforeUnmount(() => {
    for (const { el, overflow, background } of scrollLocked) Object.assign(el.style, { overflow, backgroundColor: background });
    scrollLocked = [];
});

const router = useRouter();
// The last visit's monitors at once; the reading below replaces them.
const loading = ref(!controlMemory.monitors);
const unavailable = ref(false);
const failure = ref<string | null>(null);
const repository = shallowRef<ScreenRepository | null>(null);
const author = ref('');
const timeZone = ref(controlMemory.timeZone ?? 'Europe/Berlin');
const monitors = shallowRef<Monitor[]>(controlMemory.monitors ?? []);
const monitorId = ref(controlMemory.monitorId);
const monitor = computed(() => pickMonitor(monitors.value, monitorId.value));
/** The presentations released for rehearsals, from the catalog in `steuerung`. */
const catalog = shallowRef<RehearsalCatalogDoc | null>(null);
const sheetOpen = ref(false);

/** What the monitor reported; `positionRead` – a reading came, `null` then means that the screen reports nothing. */
const position = shallowRef<PositionDoc | null>(null);
const positionRead = ref(false);
/** The time of the last reading: it changes with every one, also where it brought the same position. */
const readAt = ref(0);
/** What the middle adds to the band: the start of the service. */
const info = shallowRef<{ eventStartMs: number | null }>({ eventStartMs: null });
const tick = ref(Date.now());
const ticker = setInterval(() => (tick.value = Date.now()), 1000);

const rehearsal = useRehearsalControl({ repository, author, screenId: computed(() => monitor.value?.id), position, now: tick });
/** The position with the own rehearsal write laid over it, until the screen reports it. */
const shownPosition = computed<PositionDoc | null>(() => {
    if (!position.value) return null;
    const own = rehearsal.shown.value;
    const shown: PositionDoc = { ...position.value, rehearsal: own ? { until: own.until, ...(own.by ? { by: own.by } : {}) } : undefined };
    if (!own) delete shown.rehearsal;
    return shown;
});
const state = computed(() => (monitor.value ? monitorState(shownPosition.value, { timeZone: timeZone.value, eventStartMs: info.value.eventStartMs }) : null));
/** An immediate alert covers the screen (Plan.md 161): without a word the musicians would look for a fault. By the clock too, for a screen that went silent. */
const alertUntil = computed(() => {
    const until = position.value?.alert;
    const now = new Date(tick.value);
    return until && wallTime(now, timeZone.value) < until ? whenWords(until, now, timeZone.value) : null;
});
const rehearsalRunning = computed(() => state.value?.kind === 'rehearsal');
/** The rehearsal runs, but the screen shows no rehearsal sheet (no song, no service): the middle says so. */
const noProbeSheet = computed(() => middle.value === 'none' && rehearsalWithoutSheet(position.value));
/** Without a monitor the song of the service stands alone. */
const middle = computed(() => (monitor.value ? (positionRead.value ? (state.value?.middle ?? 'none') : 'none') : 'service'));
const serviceEventId = computed(() => {
    const sheet = position.value?.songsheet;
    return monitor.value && sheet && sheet !== true && sheet.source === 'agenda' ? sheet.eventId : undefined;
});
/** The lines the monitor shows of a part of the rehearsal song (Plan.md 159). */
const rehearsalLines = computed(() => {
    const sheet = position.value?.songsheet;
    return sheet && sheet !== true && sheet.source === 'rehearsal' ? sheet.lines : undefined;
});
const slidesPosition = computed(() => (position.value && hasSlides(position.value) ? position.value : null));
watch(middle, () => (info.value = { eventStartMs: null }));
/** The reading mode (Plan.md 138): the sheet of the running song alone, nothing that switches the screen. Only where the middle shows a song. */
const reading = ref(readReading());
watch(reading, writeReading);
const hasSong = computed(() => middle.value === 'service' || middle.value === 'rehearsal');
const readingOn = computed(() => reading.value && hasSong.value);
watch(readingOn, (on) => on && (sheetOpen.value = false));
/** Light reading (Plan.md 139 C): the whole page turns light, but only while reading; the stage stays dark. */
const light = ref(readLight());
watch(light, writeLight);
const lightOn = computed(() => readingOn.value && light.value);
watch(lightOn, () => {
    for (const { el } of scrollLocked) el.style.backgroundColor = ground();
});

const wide = useWide();

// --- reading the position of the monitor: every 3 seconds, every second for 15 after an own tap (G16), only while the page is seen ---

const lastTapMs = ref<number | null>(null);
/** This phone switched something lately (Plan.md 148): it goes first, the ones that read along stand back. */
const steering = computed(() => isSteering(lastTapMs.value, readingOn.value, tick.value));
/** ChurchTools refuses for a while (`429`): the page says so and what it shows stays. */
const limited = computed(() => limitLeft(steering.value, tick.value) > 0);
/** Counts the monitors chosen: a reading of a monitor left meanwhile is dropped. */
let run = 0;

async function read(): Promise<void> {
    const id = monitor.value?.id;
    if (!id || !repository.value) return;
    const r = run;
    const raw = await repository.value.readPosition(id);
    if (r !== run) return;
    position.value = raw;
    positionRead.value = true;
    readAt.value = Date.now();
}

const poll = usePoll({
    read,
    delay: () => pollDelay(lastTapMs.value, Date.now()),
    steering: () => steering.value,
    done: () => (failure.value = null),
    // The last position stays.
    failed: (e) => (failure.value = failureReason(e)),
});

function clicked(): void {
    lastTapMs.value = tick.value = Date.now();
    poll.schedule();
}

/**
 * A presentation by click shows a song on one of its slides (Plan.md 135, user, 2026-11-26, choice b): "Vor" stays at the end of the song,
 * so below the song a line leads to the next slide – the same click as tapping it in the list of slides.
 */
const nextSlide = computed(() => {
    const p = slidesPosition.value;
    if (!p || (middle.value !== 'service' && middle.value !== 'rehearsal')) return null;
    // After the song on the last slide there is no next one: the line does not lead back to the start, unlike "Vor".
    if (p.slides[p.slides.length - 1]?.id === p.slideId) return null;
    const id = movedSlide(p, 1);
    return id ? { id, name: p.slides.find((s) => s.id === id)?.name || t.control.slideLine(p.number + 1, p.total, '') } : null;
});
const nextSlideNotSaved = ref(false);
async function goNextSlide(): Promise<void> {
    const p = slidesPosition.value;
    const target = nextSlide.value;
    const repo = repository.value;
    if (!p || !target || !repo || !monitor.value) return;
    nextSlideNotSaved.value = false;
    clicked();
    try {
        await sendClick(repo, { screenId: monitor.value.id, playlistId: p.playlistId, action: { do: 'goto', slideId: target.id }, at: new Date().toISOString(), by: author.value || undefined });
        clicked();
    } catch (error) {
        console.warn('Der Klick konnte nicht gespeichert werden:', error);
        nextSlideNotSaved.value = true;
    }
}

/** Only where a rehearsal could be started or extended: the songs of a service on the screen rule it out anyway, and reading changes nothing. */
const agenda = useRunningAgenda({
    active: computed(() => !!repository.value && !!monitor.value?.rehearsal && positionRead.value && middle.value !== 'service' && !readingOn.value),
    timeZone,
    steering,
});
/** An agenda began meanwhile and refused the start: the page says so. */
const agendaRuns = ref(false);
/** A rehearsal still runs although an agenda does: the page asks whether to end it (user, 2027-01-01). Put away with the cross – the agenda may be of another room. */
const askPutAway = ref(false);
const askToEnd = computed(() => rehearsalRunning.value && agenda.running.value === true && !readingOn.value && !askPutAway.value);
/** From the tap until it is written, the question for the agenda included. Ending a rehearsal never waits for it. */
const starting = ref(false);
watch(agenda.running, (on) => {
    if (!on) agendaRuns.value = askPutAway.value = false;
    else if (sheetOpen.value) refuseRehearsal();
});
function refuseRehearsal(): void {
    sheetOpen.value = false;
    agendaRuns.value = true;
}

/** The sheet closes once the write went through; where it did not, it stays and says so. An agenda that runs by now refuses it. */
async function startRehearsal(playlistId: string, hours: number): Promise<void> {
    if (starting.value) return;
    const r = run;
    starting.value = true;
    try {
        if (await agenda.check()) return refuseRehearsal();
        // Another screen was chosen meanwhile, or the sheet was closed.
        if (r !== run || !sheetOpen.value) return;
        clicked();
        if (await rehearsal.start(playlistId, hours)) sheetOpen.value = false;
    } finally {
        starting.value = false;
    }
}

async function extendRehearsal(hours: number): Promise<void> {
    if (starting.value) return;
    const r = run;
    starting.value = true;
    try {
        if (await agenda.check()) {
            askPutAway.value = false;
            return;
        }
        if (r !== run) return;
        clicked();
        await rehearsal.extend(hours);
    } finally {
        starting.value = false;
    }
}
function endRehearsal(): void {
    clicked();
    void rehearsal.end();
}

function chooseMonitor(id: string): void {
    switchOpen.value = false;
    monitorId.value = id;
    controlMemory.monitorId = id;
}

/** The list under the name in the head (Plan.md 137 A): a tap beside it and Escape close it. */
const switchOpen = ref(false);
const switchBox = ref<HTMLElement | null>(null);
function closeSwitchOnOutside(event: Event): void {
    if (switchOpen.value && !switchBox.value?.contains(event.target as Node)) switchOpen.value = false;
}
function closeSwitchOnEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') switchOpen.value = false;
}
watch(
    () => monitor.value?.id,
    () => {
        ++run;
        position.value = null;
        positionRead.value = false;
        info.value = { eventStartMs: null };
        sheetOpen.value = false;
        agendaRuns.value = askPutAway.value = false;
        rehearsal.reset();
        failure.value = null;
        void poll.now();
    },
);

let gone = false;
onMounted(async () => {
    document.addEventListener('pointerdown', closeSwitchOnOutside);
    document.addEventListener('keydown', closeSwitchOnEscape);
    try {
        const [person, handle, zone] = await Promise.all([currentPerson(), getRepository(), fetchTimeZone()]);
        repository.value = handle.repository;
        author.value = displayName(person);
        timeZone.value = zone;
        if ((await handle.repository.controlCategoryId()) === null) {
            unavailable.value = true;
            return;
        }
        // The list of the released screens; where it cannot be read the page shows the service alone, as without a release.
        catalog.value = await handle.repository
            .readRehearsalScreens()
            .then((read) => read.catalog)
            .catch(() => null);
        if (gone) return;
        const before = monitor.value?.id;
        monitors.value = monitorList(catalog.value);
        Object.assign(controlMemory, { monitors: monitors.value, timeZone: zone });
        // The monitor of the memory is still there, so its watcher does not read: read here.
        if (monitor.value && monitor.value.id === before) await poll.now();
    } catch (e) {
        failure.value = failureReason(e);
    } finally {
        loading.value = false;
    }
});

onBeforeUnmount(() => {
    gone = true;
    ++run;
    clearInterval(ticker);
    document.removeEventListener('pointerdown', closeSwitchOnOutside);
    document.removeEventListener('keydown', closeSwitchOnEscape);
});
</script>

<template>
    <main class="infoscreen-designer control" :class="{ light: lightOn }" data-testid="control-page">
        <header class="head" data-testid="control-head">
            <a href="/" class="back" data-testid="control-back" :aria-label="t.control.backAria" @click.prevent="leaveControl(!!router.options.history.state.back)"><Icon name="back" :size="20" /></a>
            <template v-if="monitor && !unavailable">
                <!-- With several screens the name is the switch (user, 2026-11-27): the arrow says it opens; with one it is a name and nothing more. The TV before it says the name is a screen. -->
                <div v-if="monitors.length > 1" ref="switchBox" class="monitor-switch">
                    <button type="button" class="switch-button" aria-haspopup="true" :aria-expanded="switchOpen" :aria-label="t.control.monitorSwitchLabel(monitor.name)" data-testid="monitor-switch" @click="switchOpen = !switchOpen">
                        <Icon name="tv" :size="18" class="monitor-icon" /><span class="monitor-name" data-testid="monitor-name">{{ monitor.name }}</span><Icon name="chevron-down" :size="14" class="switch-chevron" />
                    </button>
                    <ul v-if="switchOpen" class="switch-list" role="group" :aria-label="t.control.screenChoose">
                        <li v-for="m in monitors" :key="m.id">
                            <button type="button" :class="{ chosen: m.id === monitor.id }" :aria-pressed="m.id === monitor.id" :data-testid="`monitor-option-${m.id}`" @click="chooseMonitor(m.id)">{{ m.name }}</button>
                        </li>
                    </ul>
                </div>
                <span v-else class="monitor-switch"><Icon name="tv" :size="18" class="monitor-icon" /><span class="monitor-name" data-testid="monitor-name">{{ monitor.name }}</span></span>
            </template>
            <!-- Beside the eye, only while reading (in the head of the sheet it squeezed the title); the icon shows what a tap brings. -->
            <button v-if="readingOn && !unavailable && !loading" type="button" class="read" :aria-label="light ? t.control.readerDark : t.control.readerLight" data-testid="reader-light" @click="light = !light"><Icon :name="light ? 'moon' : 'sun'" :size="22" /></button>
            <button v-if="hasSong && !unavailable && !loading" type="button" class="read" :class="{ on: reading }" :aria-pressed="reading" :aria-label="t.control.reading" data-testid="control-read" @click="reading = !reading"><Icon name="eye" :size="22" /></button>
            <h1>{{ t.control.title }}</h1>
        </header>
        <div class="middle" data-testid="control-middle">
            <p v-if="loading" class="note">{{ t.control.loading }}</p>
            <p v-else-if="unavailable" class="note">{{ t.control.unavailable }}</p>
            <template v-else>
                <ControlMonitorCard
                    v-if="monitor"
                    :monitor="monitor"
                    :state="state"
                    :silent="positionRead && !position"
                    :rehearsal-running="rehearsalRunning"
                    :agenda-running="agenda.running.value"
                    :busy="rehearsal.busy.value"
                    :transfer="rehearsal.transfer.value"
                    :readonly="readingOn"
                    @start-rehearsal="sheetOpen = true"
                    @extend="extendRehearsal"
                    @end-rehearsal="endRehearsal"
                />
                <ControlRehearsalSheet
                    v-if="sheetOpen && monitor && !readingOn"
                    :monitor-name="monitor.name"
                    :playlists="catalog?.playlists ?? []"
                    :busy="starting || rehearsal.busy.value"
                    :not-saved="rehearsal.notSaved.value"
                    @close="sheetOpen = false"
                    @start="startRehearsal"
                />
                <p v-if="alertUntil && !readingOn" class="alert-note" role="status" data-testid="control-alert"><Icon name="megaphone" :size="18" />{{ t.control.alertRuns(alertUntil) }}</p>
                <p v-if="rehearsal.notSaved.value && !sheetOpen" class="warn" role="alert">{{ t.control.notSaved }}</p>
                <p v-if="agendaRuns" class="warn" role="alert" data-testid="control-agenda-runs">{{ t.control.rehearsalAgendaRuns }}</p>
                <div v-if="askToEnd" class="ask" role="status" data-testid="control-agenda-ask">
                    <span class="ask-text">{{ t.control.agendaAsk }}</span>
                    <button type="button" class="ask-end" :disabled="rehearsal.busy.value" data-testid="control-agenda-end" @click="endRehearsal">{{ t.control.agendaAskEnd }}</button>
                    <button type="button" class="ask-close" :aria-label="t.control.agendaAskClose" data-testid="control-agenda-close" @click="askPutAway = true"><Icon name="close" :size="18" /></button>
                </div>
                <p v-if="limited" class="warn" role="alert" data-testid="control-limited">{{ t.control.limited }}</p>
                <p v-else-if="failure" class="warn" role="alert">{{ failure }}</p>
                <ControlService v-if="middle === 'service'" :repository="repository" :author="author" :time-zone="timeZone" :event-id="serviceEventId" :show-plan="!monitor" :reading="readingOn" :report="position" :steering="steering" :wide="wide" @info="(next) => (info = next)" @tapped="clicked" />
                <ControlRehearsal v-else-if="middle === 'rehearsal' && repository" :repository="repository" :author="author" :reading="readingOn" :report="position?.song" :lines="rehearsalLines" :steering="steering" :wide="wide" @tapped="clicked" />
                <button v-if="nextSlide && !readingOn" type="button" class="next-slide" data-testid="control-next-slide" @click="goNextSlide">{{ t.control.nextSlide(nextSlide.name) }}</button>
                <p v-if="nextSlide && !readingOn && nextSlideNotSaved" class="warn" role="alert">{{ t.control.notSaved }}</p>
                <p v-else-if="noProbeSheet" class="note" data-testid="monitor-no-sheet">{{ t.control.noProbeSheet }}</p>
                <ControlSlides
                    v-else-if="middle === 'slides' && repository && slidesPosition && monitor"
                    :repository="repository"
                    :author="author"
                    :screen-id="monitor.id"
                    :position="slidesPosition"
                    :read-at="readAt"
                    @clicked="clicked"
                />
            </template>
        </div>
        <div id="control-bar" class="bar" data-testid="control-bar" />
    </main>
</template>

<style scoped>
/* Lies over the whole window (Plan.md 135): the z-index is above the bar of ChurchTools (1040), its app banner and its dialogs (1100). */
.control {
    position: fixed;
    inset: 0;
    z-index: 2000;
    box-sizing: border-box;
    height: 100vh;
    height: 100dvh;
    /* Three zones: the head and the bar stand fixed, only the middle may roll. */
    display: flex;
    flex-direction: column;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    background: var(--c-ground);
    color: var(--c-text);
    font-size: 1.1rem;
    /* The side margin grows with the window: 16 px on a phone, about 30 px on an iPad upright, 43 px across. */
    /* The edge all round (user, 2026-11-27: symmetric, top and bottom too, a step narrower than before): on phones the old 12 px above and
       below and 16 px at the sides stay; on a tablet it grows evenly – about 23 px upright, 33 px across. */
    --edge: clamp(12px, 4vw - 8px, 44px);
    --gutter: max(16px, var(--edge));
    /* The page is always dark: the help "?" takes the turquoise of the dark mode of the designer. */
    --d-help: var(--color-teal-300, oklch(85.5% 0.138 181.071));
    --d-surface: var(--c-ground);
    /*
     * The colours of the page (Plan.md 139 B), dark – so that the reading mode can make them light in one place. The signals
     * (live yellow, green, red, the purple of the bands, "Beenden") stay fixed in their components.
     */
    --c-ground: #101114;
    --c-ink: #111318;
    --c-band: #1b1e25;
    --c-card: #1d2027;
    --c-raised: #2a2e37;
    --c-line: #3a3f4a;
    --c-line-strong: #6b7180;
    --c-text: #f1f2f4;
    --c-text-soft: #e6e8ec;
    --c-text-2: #c9ced6;
    --c-muted: #b8bcc4;
    --c-muted-2: #9aa0aa;
    --c-faint: #8b919c;
    --c-fainter: #7d828c;
    --c-accent: #8ab4ff;
    --c-accent-2: #6ea8ff;
    --c-accent-fill: #2f6fed;
}
/*
 * Light reading (Plan.md 139 C): the same roles, dark text on white; the chords in a dark blue. Only the reading mode turns it on – the
 * stage keeps the dark. `color-scheme` lets the scroll bars follow.
 */
.control.light {
    color-scheme: light;
    --c-ground: #ffffff;
    --c-ink: #ffffff;
    --c-band: #eef0f3;
    --c-card: #ffffff;
    --c-raised: #e3e6eb;
    --c-line: #d3d7de;
    --c-line-strong: #8a909c;
    --c-text: #14161a;
    --c-text-soft: #22252c;
    --c-text-2: #3a3f49;
    --c-muted: #4b515c;
    --c-muted-2: #5c626d;
    --c-faint: #646a75;
    --c-fainter: #737985;
    --c-accent: #1d4ed8;
    --c-accent-2: #1e56c8;
    --c-accent-fill: #2f6fed;
}
/* The line of the monitor stays in the reading mode (ControlMonitorCard.vue): on white, its dot and word are darker. */
.control.light :deep(.tone-rehearsal) {
    --dot: #ca8a04;
    --word: #854d0e;
}
.control.light :deep(.tone-presentation) {
    --dot: #7c3aed;
    --word: #5b21b6;
}
.control.light :deep(.tone-service) {
    --dot: #16a34a;
    --word: #166534;
}
/*
 * The page is also `.infoscreen-designer`: ChurchTools' dark mode gives the designer its own surfaces (theme.css, Plan.md 139), which
 * would reach this page too, depending on the order of the stylesheets. The page keeps its own – this selector weighs more.
 */
:global(.dark) .infoscreen-designer.control {
    --d-surface: var(--c-ground);
}
/* The title stays for screen readers; the link says it for the eyes. */
h1 {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}
.head {
    flex: none;
    display: flex;
    align-items: center;
    min-width: 0;
    gap: 8px;
    padding: var(--edge) var(--gutter) 4px;
}
/* Head (Plan.md 137 A): the back button with the arrow alone, 44 × 44, in the frame of the editor's "zurück" (user, 2026-11-26), in the dark of this page. */
.back {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    border: 1px solid var(--c-line);
    border-radius: 10px;
    background: var(--c-card);
    color: var(--c-text);
    text-decoration: none;
}
.back:active {
    border-color: var(--c-line-strong);
}
/* The eye at the right of the head: flat like the back button; lit while the reading mode is on. */
.read {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 10px;
}
.read.on {
    border-color: var(--c-accent);
    color: var(--c-accent);
}
/* A flex box of its own: with a percentage width on the button, Safari sized the name to almost nothing ("Confide…", user, 2026-11-27). */
.monitor-switch {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
}
/* Bold, but not `strong`: ChurchTools colours that dark blue. */
.monitor-name {
    min-width: 0;
    padding: 0 6px 0 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--c-text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
span.monitor-switch {
    align-items: center;
    gap: 6px;
    height: 44px;
}
/* The TV before the name, in both cases (user, 2026-11-27). */
.monitor-icon {
    flex: none;
    margin-left: 6px;
    color: var(--c-muted-2);
}
button {
    border: 1px solid var(--c-line);
    border-radius: 8px;
    background: var(--c-card);
    color: var(--c-text);
    font: inherit;
    cursor: pointer;
}
/* The name as the switch: no frame, so it reads as the name; the arrow says it opens. */
.switch-button {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    height: 44px;
    padding: 0;
    border-color: transparent;
    background: none;
}
.switch-chevron {
    flex: none;
    color: var(--c-muted-2);
}
.switch-button[aria-expanded='true'] .switch-chevron {
    color: var(--c-text);
}
.switch-list {
    position: absolute;
    z-index: 5;
    top: 100%;
    left: 0;
    margin: 4px 0 0;
    padding: 4px;
    min-width: 200px;
    max-width: calc(100vw - 32px);
    list-style: none;
    border: 1px solid var(--c-line);
    border-radius: 10px;
    background: var(--c-card);
}
.switch-list button {
    width: 100%;
    min-height: 48px;
    padding: 0 12px;
    border: 0;
    background: none;
    text-align: left;
}
.switch-list button.chosen {
    background: var(--c-raised);
    font-weight: 600;
}
/* A column: the card stands, the song or the slides take what is left and roll inside their own card – the page does not scroll. */
.middle {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 14px;
    /* 8 px above: the line of the monitor reaches into it (its tap area), and what rolls is cut off here. */
    padding: 8px var(--gutter) 12px;
}
/* Without the bar (the reading mode) the middle keeps the edge below itself. */
.control:has(.bar:empty) .middle {
    padding-bottom: var(--edge);
}
.middle > :deep(*) {
    min-width: 0;
}
.bar {
    flex: none;
    /* As in the drafts (Plan.md 137 C): no rule above; 18 px below, so eight parts of a song fit a small phone with the bar. */
    padding: 12px max(12px, var(--edge)) max(18px, var(--edge));
    background: var(--c-ground);
}
.bar:empty {
    display: none;
}
p {
    margin: 0;
}
.note {
    color: var(--c-muted);
}
.warn {
    flex: none;
    padding: 10px 12px;
    border-radius: 8px;
    background: #4a2020;
}
/* Says what stands on the screen, nothing went wrong: quieter than a warning. */
.alert-note {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--c-card);
    box-shadow: inset 0 0 0 1px #b3141c;
    color: var(--c-text);
}
/* An agenda runs beside the rehearsal: one row, the yellow of the rehearsal it asks to end. */
.ask {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0 4px 14px;
    border-radius: 12px;
    background: #2b2610;
}
.ask-text {
    flex: 1 1 auto;
    font-size: 15px;
    line-height: 1.3;
}
.ask button {
    flex: none;
    min-height: 44px;
    border: 0;
    background: none;
    color: #facc15;
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
}
.ask button:disabled {
    opacity: 0.4;
}
.ask .ask-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    color: var(--c-text-2);
}
/* Like "Danach" below the song: a flat row, one tap away (Plan.md 137 B) – the next slide of a presentation by click (Plan.md 135, choice b). */
.next-slide {
    min-height: 52px;
    padding: 0 16px;
    border: 0;
    border-radius: 12px;
    background: var(--c-band);
    color: var(--c-text);
    font: inherit;
    font-size: 16px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
}
</style>
