<script setup lang="ts">
/**
 * The immediate alert (Plan.md 160): sent to the chosen screens in one go, or – while one runs – changed. There is only one
 * at a time. The end is required and stored as the church's wall time; a chosen span counts from the click on the button.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { failureReason } from './failure-reason';
import { t } from '../i18n/designer';
import type { AlertDoc, ThemeDoc } from '../model/schema';
import { SCHEMA_VERSION } from '../model/schema';
import { alertShown } from '../player/alert';
import AlertView from '../player/AlertView.vue';
import StageView from '../player/StageView.vue';
import { fitStage } from '../player/stage';
import { wallTime } from '../player/banner';
import { ConflictError, type AlertTarget, type ConflictInfo, type ScreenRepository } from '../store/screen-repository';
import { untilAfter, untilProblem, wallWords, whenWords } from './alert-time';
import { aliveState } from './alive';
import Icon from './Icon.vue';
import { useConfirm } from './useConfirm';
import { useUnsavedGuard } from './useUnsavedGuard';
import { useHeartbeats } from './useHeartbeats';
import { vTip } from './tip';
import { vModal } from './modal';

const { confirm } = useConfirm();

const props = defineProps<{ repository: ScreenRepository; author: string; theme: ThemeDoc; timeZone: string }>();
const emit = defineEmits<{ close: []; saved: [] }>();

type Span = 30 | 60 | 180 | 'until';
const SPANS: { value: Span; label: string }[] = [
    { value: 30, label: t.alert.spans.half },
    { value: 60, label: t.alert.spans.one },
    { value: 180, label: t.alert.spans.three },
    { value: 'until', label: t.alert.spans.until },
];
const LOOKS = ['urgent', 'note'] as const;

const dialog = ref<HTMLElement | null>(null);
const loading = ref(true);
const loadError = ref<string | null>(null);
const saving = ref(false);
const saveError = ref<string | null>(null);
const conflict = ref<ConflictInfo | null>(null);
/** Someone ended it while the form stood open: what was typed stays, the next click sends it as a new one. */
const ended = ref(false);
/** For the words about the end and whether it is still ahead; the send reads the clock itself. */
const now = ref(new Date());
const ticker = setInterval(() => (now.value = new Date()), 5000);
onBeforeUnmount(() => clearInterval(ticker));

/** What is stored, running or over – the save replaces it against its revision. */
const stored = shallowRef<AlertDoc | null>(null);
const targets = shallowRef<AlertTarget[]>([]);
const look = ref<AlertDoc['look']>('urgent');
const title = ref('');
const text = ref('');
const span = ref<Span>(60);
const custom = ref('');
const selected = ref<Set<string>>(new Set());
/** What `load` set up, to tell an actual edit from the form just having opened. */
const startJson = ref('');

const { heartbeats, now: heartbeatNow, refreshHeartbeats } = useHeartbeats(shallowRef(props.repository));

const formJson = (): string => JSON.stringify([look.value, title.value, text.value, span.value, custom.value, [...selected.value].sort()]);
const dirty = computed(() => !loading.value && formJson() !== startJson.value);

const until = computed(() => (span.value === 'until' ? custom.value : untilAfter(now.value, span.value, props.timeZone)));
const problem = computed(() => untilProblem(until.value, now.value, props.timeZone));
const goes = computed(() => {
    if (!until.value) return '';
    const { day, time } = wallWords(until.value, now.value, props.timeZone);
    return day ? t.alert.goesOn(day, time) : t.alert.goesAt(time);
});
const canSend = computed(
    () => !loading.value && !loadError.value && !saving.value && title.value.trim() !== '' && selected.value.size > 0 && !problem.value,
);

async function load(): Promise<void> {
    loading.value = true;
    loadError.value = null;
    saveError.value = null;
    conflict.value = null;
    ended.value = false;
    try {
        const [alert, screens] = await Promise.all([props.repository.loadAlert(), props.repository.alertTargets()]);
        now.value = new Date();
        stored.value = alert;
        targets.value = screens;
        const running = alertShown(alert, now.value, props.timeZone) ? alert : null;
        look.value = running?.look ?? 'urgent';
        title.value = running?.title ?? '';
        text.value = running?.text ?? '';
        span.value = running ? 'until' : 60;
        custom.value = running?.until ?? '';
        // New: every screen but those the musicians read from – the alert would cover the song. Deleted screens drop out.
        selected.value = new Set(
            screens.filter((s) => (running ? running.screenIds.includes(s.screen.id) : !s.agenda && !s.songsheet)).map((s) => s.screen.id),
        );
    } catch (e) {
        loadError.value = failureReason(e);
    } finally {
        loading.value = false;
        startJson.value = formJson();
    }
}

onMounted(() => {
    dialog.value?.focus();
    void load();
    void refreshHeartbeats();
});

function chooseSpan(value: Span): void {
    if (value === 'until' && !custom.value) custom.value = untilAfter(new Date(), 60, props.timeZone);
    span.value = value;
}

function toggle(id: string, on: boolean): void {
    const next = new Set(selected.value);
    if (on) next.add(id);
    else next.delete(id);
    selected.value = next;
}

/** The line below a screen's name: what would be covered, else whether the screen can be reached. */
function lineOf(target: AlertTarget): { text: string; offline?: boolean } | null {
    if (target.agenda && target.songsheet) return { text: t.alert.showsBoth };
    if (target.agenda) return { text: t.alert.showsAgenda };
    if (target.songsheet) return { text: t.alert.showsSheet };
    const heartbeat = heartbeats.value?.get(target.screen.slug);
    if (!heartbeat) return null;
    const state = aliveState(heartbeat, heartbeatNow.value, props.timeZone);
    if (state.kind === 'online') return { text: t.alert.online };
    if (state.kind !== 'offline') return null;
    const since = whenWords(wallTime(new Date(heartbeat.at), props.timeZone), heartbeatNow.value, props.timeZone);
    return { text: t.alert.offlineSince(since), offline: true };
}

async function send(): Promise<void> {
    if (!canSend.value) return;
    saving.value = true;
    saveError.value = null;
    conflict.value = null;
    ended.value = false;
    try {
        const at = new Date();
        const end = span.value === 'until' ? custom.value : untilAfter(at, span.value, props.timeZone);
        now.value = at;
        if (untilProblem(end, at, props.timeZone)) return;
        const words = text.value.trim();
        await props.repository.saveAlert(
            {
                title: title.value.trim(),
                ...(words ? { text: words } : {}),
                look: look.value,
                until: end,
                screenIds: [...selected.value],
            },
            {
                expectedRevision: stored.value?.revision ?? null,
                expectedUpdatedAt: stored.value?.updatedAt,
                updatedBy: props.author,
                replacesExpired: !!stored.value && !alertShown(stored.value, at, props.timeZone),
            },
        );
        emit('saved');
    } catch (e) {
        if (e instanceof ConflictError && e.current.revision === 0) {
            stored.value = null;
            ended.value = true;
        } else if (e instanceof ConflictError) conflict.value = e.current;
        else saveError.value = failureReason(e);
    } finally {
        saving.value = false;
    }
}

useUnsavedGuard(() => dirty.value, t.alert.discard);

// Nothing is typed or closed while it is being written; the focus the lock took comes back (Plan.md 161).
watch(saving, (on) => on || void nextTick(() => dialog.value?.focus()));

async function close(): Promise<void> {
    if (saving.value) return;
    if (dirty.value && !(await confirm({ message: t.alert.discard, confirmLabel: t.common.discard, danger: true }))) return;
    emit('close');
}

// The preview: the player's own alert on a 16:9 stage, in a box whose height follows its measured width.
const STAGE = { width: 1920, height: 1080 };
const preview = computed<AlertDoc>(() => ({
    schema: { ...SCHEMA_VERSION },
    kind: 'alert',
    id: 'alert',
    title: title.value.trim() || t.alert.headline,
    ...(text.value.trim() ? { text: text.value.trim() } : {}),
    look: look.value,
    until: until.value,
    screenIds: [...selected.value],
    revision: 1,
    updatedBy: props.author,
}));
const previewWidth = ref(0);
const fit = computed(() => fitStage({ width: previewWidth.value, height: (previewWidth.value * 9) / 16 }, STAGE));
let observer: ResizeObserver | null = null;
function observe(el: unknown): void {
    if (el instanceof HTMLElement) {
        observer?.disconnect();
        observer = new ResizeObserver(([entry]) => {
            if (entry) previewWidth.value = entry.contentRect.width;
        });
        observer.observe(el);
    }
}
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <div class="d-dialog-backdrop" @click.self="close">
        <section
            ref="dialog"
            v-modal="close"
            :inert="saving || undefined"
            class="d-dialog alert-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="alert-dialog-title"
            tabindex="-1"
            data-testid="alert-dialog"
        >
            <header class="head">
                <h2 id="alert-dialog-title">{{ t.alert.title }}</h2>
                <button v-tip="t.common.close" class="d-btn d-btn--icon" type="button" :aria-label="t.common.close" @click="close">
                    <Icon name="close" />
                </button>
            </header>
            <p v-if="loading" class="muted">{{ t.common.loading }}</p>
            <p v-else-if="loadError" class="d-banner d-banner--error" role="alert">{{ loadError }}</p>
            <template v-else>
                <div
                    :ref="observe"
                    class="preview-box"
                    :style="previewWidth ? { height: `${(previewWidth * 9) / 16}px` } : undefined"
                    :class="{ blank: !title.trim() }"
                    aria-hidden="true"
                    data-testid="alert-preview"
                >
                    <StageView v-if="previewWidth" :width="STAGE.width" :height="STAGE.height" :fit="fit">
                        <AlertView :alert="preview" :theme="theme" :width="STAGE.width" :height="STAGE.height" />
                    </StageView>
                </div>

                <div class="segment" role="group" :aria-label="t.alert.look">
                    <button
                        v-for="value in LOOKS"
                        :key="value"
                        type="button"
                        :class="{ on: look === value }"
                        :aria-pressed="look === value"
                        :data-testid="`alert-look-${value}`"
                        @click="look = value"
                    >
                        <span class="dot" :style="{ background: value === 'urgent' ? '#b3141c' : theme.accent }" aria-hidden="true" />
                        {{ t.alert.looks[value] }}
                    </button>
                </div>

                <label class="d-field block">
                    {{ t.alert.headline }}
                    <input v-model="title" type="text" maxlength="80" required data-testid="alert-title">
                </label>
                <label class="d-field block">
                    {{ t.alert.text }}
                    <textarea v-model="text" rows="3" maxlength="300" data-testid="alert-text" />
                </label>

                <div class="block">
                    <span id="alert-span-label" class="label">{{ t.alert.showFor }}</span>
                    <div class="segment" role="group" aria-labelledby="alert-span-label">
                        <button
                            v-for="o in SPANS"
                            :key="o.value"
                            type="button"
                            :class="{ on: span === o.value }"
                            :aria-pressed="span === o.value"
                            :data-testid="`alert-span-${o.value}`"
                            @click="chooseSpan(o.value)"
                        >
                            {{ o.label }}
                        </button>
                    </div>
                    <input
                        v-if="span === 'until'"
                        v-model="custom"
                        class="until"
                        type="datetime-local"
                        :aria-label="t.alert.spans.until"
                        data-testid="alert-until"
                    >
                    <p v-if="problem" class="note note--problem" role="alert" data-testid="alert-problem">{{ t.alert.problems[problem] }}</p>
                    <p v-else class="note" data-testid="alert-goes">{{ goes }}</p>
                </div>

                <div class="block">
                    <h3>{{ t.common.screens }}</h3>
                    <p v-if="!targets.length" class="note">{{ t.alert.noScreens }}</p>
                    <ul v-else class="screens d-choices d-choices--two">
                        <li v-for="target in targets" :key="target.screen.id">
                            <label class="d-choice">
                                <input
                                    type="checkbox"
                                    :checked="selected.has(target.screen.id)"
                                    :data-testid="`alert-screen-${target.screen.id}`"
                                    @change="toggle(target.screen.id, ($event.target as HTMLInputElement).checked)"
                                >
                                <span class="d-choice-text">
                                    <span>{{ target.screen.name }}</span>
                                    <small v-if="lineOf(target)" :class="{ offline: lineOf(target)!.offline }">{{ lineOf(target)!.text }}</small>
                                </span>
                            </label>
                        </li>
                    </ul>
                </div>

                <p class="note block">{{ t.alert.hint }}</p>

                <p v-if="conflict" class="d-banner d-banner--error" role="alert">
                    {{ t.alert.conflict(conflict.updatedBy) }}
                    <button class="d-btn" type="button" data-testid="alert-reload" @click="load">{{ t.schedules.dialog.reload }}</button>
                </p>
                <p v-if="ended" class="d-banner d-banner--warning" role="alert" data-testid="alert-ended">{{ t.alert.ended }}</p>
                <p v-if="saveError" class="d-banner d-banner--error" role="alert">{{ saveError }}</p>
            </template>

            <div class="d-dialog-actions actions">
                <button class="d-btn" type="button" data-testid="alert-cancel" @click="close">{{ t.common.cancel }}</button>
                <button
                    class="d-btn"
                    :class="look === 'urgent' ? 'send--urgent' : 'd-btn--primary'"
                    type="button"
                    :disabled="!canSend"
                    data-testid="alert-send"
                    @click="send"
                >
                    {{ saving ? t.alert.sending : t.alert.send(selected.size) }}
                </button>
            </div>
        </section>
    </div>
</template>

<style scoped>
/* Plain blocks under each other: a flex or grid column would squeeze the preview while the stage still paints its size. */
.alert-dialog {
    display: block;
    width: min(760px, 100%);
    overflow-y: auto;
}
.head {
    display: flex;
    align-items: center;
    justify-content: space-between;
}
h2,
h3 {
    margin: 0;
}
.alert-dialog h2 {
    margin: 0;
}
h3 {
    margin-bottom: var(--d-space-2);
    font-size: 1em;
}
.muted {
    color: var(--d-text-muted);
}
.preview-box {
    position: relative;
    overflow: hidden;
    width: min(100%, 480px);
    margin: var(--d-space-3) auto 0;
    aspect-ratio: 16 / 9;
    border-radius: var(--d-radius);
    pointer-events: none;
}
/* Without a title the word "Überschrift" only holds its place. */
.preview-box.blank {
    opacity: 0.55;
}
.block,
.alert-dialog > .segment {
    margin-top: var(--d-space-3);
}
.label {
    display: block;
    margin-bottom: var(--d-space-1);
    color: var(--d-text-muted);
    font-size: var(--d-size-sm);
}
.segment {
    display: flex;
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--d-divider);
    border-radius: var(--d-radius-lg);
    background: var(--d-panel);
}
.segment button {
    display: inline-flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: var(--d-space-2);
    min-height: calc(var(--d-control-h) - 6px);
    padding: 0 var(--d-space-2);
    border: 0;
    border-radius: var(--d-radius);
    background: transparent;
    color: var(--d-text-muted);
    font: inherit;
    cursor: pointer;
}
.segment button.on {
    background: var(--d-surface);
    color: var(--d-text);
    font-weight: var(--d-weight-button);
    box-shadow: 0 1px 3px #0f172a33;
}
.dot {
    width: 0.8em;
    height: 0.8em;
    border-radius: 50%;
}
textarea {
    resize: vertical;
}
.until {
    margin-top: var(--d-space-2);
}
.note {
    margin-bottom: 0;
    color: var(--d-text-muted);
    font-size: var(--d-size-sm);
}
p.note:not(.block) {
    margin-top: var(--d-space-1);
}
.note--problem {
    color: var(--d-danger-ink);
}
.screens {
    margin: 0;
    padding: 0;
    list-style: none;
}
.screens .d-choice {
    height: 100%;
    box-sizing: border-box;
}
.d-choice-text .offline {
    color: var(--d-danger-ink);
}
.actions {
    margin-top: var(--d-space-4);
}
.send--urgent {
    border-color: #b3141c;
    background: #b3141c;
    color: #fff;
    font-weight: var(--d-weight-button);
}
.alert-dialog .send--urgent:hover:not(:disabled) {
    border-color: #b3141c;
    background: #b3141c;
    filter: brightness(1.12);
}
@media (max-width: 48rem) {
    .screens.d-choices {
        grid-template-columns: minmax(0, 1fr);
    }
    /* The buttons stay in reach while the dialog scrolls, side by side. */
    .alert-dialog {
        padding-bottom: 0;
    }
    .actions {
        position: sticky;
        bottom: 0;
        z-index: 1;
        margin: var(--d-space-4) calc(-1 * var(--d-space-5)) 0;
        padding: var(--d-space-3) var(--d-space-4);
        border-top: 1px solid var(--d-divider);
        background: var(--d-surface);
        flex-wrap: nowrap;
    }
    .actions > * {
        min-width: 0;
        padding-inline: var(--d-space-3);
    }
}
</style>
