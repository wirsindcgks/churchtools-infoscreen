<script setup lang="ts">
/**
 * The line under the head of the phone page (Plan.md 137 A, without a background since 159): one line that says what the screen shows – the word of the kind in bold
 * (Probe, Präsentation, Gottesdienst, Zeitplan), behind it the details. While a rehearsal runs the whole line is a button that opens a sheet
 * with "+1 Std", "+2 Std" and "Beenden"; where the screen is released for rehearsals, "Probe starten" stands at its right. Notes of the
 * transfer and of a silent screen take the place of the details.
 */
import { computed, ref } from 'vue';
import { t } from '../i18n/designer';
import type { Monitor, MonitorState } from './monitor-state';
import ControlSheet from './ControlSheet.vue';
import { EXTEND_HOURS } from './rehearsal-override';

const transferText = { saving: t.control.transferSaving, start: t.control.transferStart, extend: t.control.transferExtend, end: t.control.transferEnd, late: t.control.transferLate };

const props = defineProps<{
    monitor: Monitor;
    /** `null` – no position (yet): see `silent`. */
    state: MonitorState | null;
    /** The position was read and there is none. */
    silent: boolean;
    /** A rehearsal runs at the screen: the band then opens the sheet to extend and end it. */
    rehearsalRunning: boolean;
    /** An agenda runs in ChurchTools (`null` = not known yet): no rehearsal can be started or extended, only ended (user, 2027-01-01). */
    agendaRunning: boolean | null;
    /** The write of the rehearsal is on its way: the buttons rest. */
    busy: boolean;
    /** Between the tap and the screen taking it: the band says what happens meanwhile (see `useRehearsalControl`). */
    transfer?: 'saving' | 'start' | 'extend' | 'end' | 'late' | null;
    /** The reading mode: the band only says, it changes nothing and opens nothing. */
    readonly?: boolean;
}>();
const emit = defineEmits<{ startRehearsal: []; extend: [hours: number]; endRehearsal: [] }>();

const sheetOpen = ref(false);
/** Not while a service runs: a tap by mistake must not take the screen away from it (user, 2026-11-27). */
const canStart = computed(() => !props.readonly && !props.rehearsalRunning && props.agendaRunning === false && props.monitor.rehearsal && props.state?.kind !== 'service');
const opens = computed(() => props.rehearsalRunning && !props.readonly);
const visible = computed(() => !!props.state || props.silent || !!props.transfer || canStart.value);
const kind = computed(() => props.state?.kind ?? 'none');
/** A name stands behind its word with a dot; the time and the rehearsal line stand behind it as they are. */
const detail = computed(() => (props.state?.detail && (kind.value === 'presentation' || kind.value === 'schedule') ? `· ${props.state.detail}` : (props.state?.detail ?? null)));

function extend(hours: number): void {
    sheetOpen.value = false;
    emit('extend', hours);
}
function end(): void {
    sheetOpen.value = false;
    emit('endRehearsal');
}
</script>

<template>
    <section v-if="visible" class="monitor" data-testid="control-monitor">
        <component :is="opens ? 'button' : 'div'" class="band" :class="`tone-${kind}`" :type="opens ? 'button' : undefined" data-testid="monitor-band" @click="opens && (sheetOpen = true)">
            <span class="dot" aria-hidden="true" />
            <span class="text">
                <b v-if="state?.chip" class="word" data-testid="monitor-chip">{{ state.chip }}</b>
                <template v-if="transfer">
                    {{ ' ' }}<span class="transfer" :class="{ late: transfer === 'late' }" role="status" data-testid="monitor-transfer"><span v-if="transfer !== 'late'" class="transfer-ring" aria-hidden="true" />{{ transferText[transfer] }}</span>
                </template>
                <template v-else-if="silent">
                    <span data-testid="monitor-silent">{{ t.control.monitorSilent }}</span>
                </template>
                <template v-else-if="detail">
                    {{ ' ' }}<span data-testid="monitor-detail">{{ detail }}</span>
                </template>
            </span>
            <span v-if="opens" class="pill" data-testid="monitor-change">{{ t.control.rehearsalChange }}</span>
            <button v-else-if="canStart" type="button" class="start" data-testid="monitor-rehearsal" @click="emit('startRehearsal')"><span class="pill">{{ t.control.rehearsalStart }}</span></button>
        </component>
        <ControlSheet v-if="sheetOpen && opens" :title="t.control.rehearsalSheetTitle(monitor.name)" icon="tv" @close="sheetOpen = false">
            <p v-if="agendaRunning" class="note" data-testid="monitor-agenda-runs">{{ t.control.rehearsalExtendAgendaRuns }}</p>
            <div v-else class="row">
                <button v-for="h in EXTEND_HOURS" :key="h" type="button" class="choice" :disabled="busy" :data-testid="`monitor-extend-${h}`" @click="extend(h)">{{ t.control.rehearsalExtend(h) }}</button>
            </div>
            <button type="button" class="choice end" :disabled="busy" data-testid="monitor-end" @click="end">{{ t.control.rehearsalEnd }}</button>
        </ControlSheet>
    </section>
</template>

<style scoped>
.monitor {
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
}
p {
    margin: 0;
}
/* The colours of the drafts (Plan.md 137 A): dot and word. */
.band {
    --dot: var(--c-faint);
    --word: var(--c-text-2);
    display: flex;
    align-items: center;
    gap: 10px;
    box-sizing: border-box;
    width: 100%;
    /* Looks 28 px high, but is 44 px to the finger. */
    min-height: 44px;
    margin: -8px 0;
    padding: 0 2px;
    border: 0;
    background: none;
    color: var(--c-text);
    font: inherit;
    font-size: 15px;
    text-align: left;
}
button.band {
    cursor: pointer;
}
.tone-rehearsal {
    --dot: #facc15;
    --word: #facc15;
}
.tone-presentation {
    --dot: #a78bfa;
    --word: #c4b5fd;
}
.tone-service {
    --dot: #4ade80;
    --word: #86efac;
}
.dot {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--dot);
}
.text {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.word {
    font-weight: 600;
    color: var(--word);
}
/* A word in a frame instead of "›" (user, 2026-11-27): it looks like a button, the frame in the colour of the band. */
.pill {
    flex: none;
    display: inline-flex;
    align-items: center;
    height: 28px;
    padding: 0 12px;
    border: 1px solid var(--dot);
    border-radius: 999px;
    color: var(--word);
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
}
/* The whole height of the band is the target; the label sits at the right edge. */
.start {
    flex: none;
    align-self: stretch;
    display: flex;
    align-items: center;
    margin: 0 -2px 0 0;
    padding: 0 0 0 8px;
    border: 0;
    background: none;
    color: var(--c-text-2);
    font: inherit;
    cursor: pointer;
}
.note {
    color: var(--c-muted);
}
.row {
    display: flex;
    gap: 8px;
}
.choice {
    flex: 1 1 0;
    min-height: 52px;
    padding: 0 12px;
    border: 1px solid var(--c-line);
    border-radius: 10px;
    background: var(--c-raised);
    color: var(--c-text);
    font: inherit;
    cursor: pointer;
}
/* Longer in green, end in red (user, 2026-11-27): the two kinds of tap tell themselves apart at a glance. */
.row .choice {
    border-color: #2f7a4b;
    background: #143d24;
    color: #bbf7d0;
}
.choice.end {
    width: 100%;
    border-color: #8b2c2c;
    background: #4a1717;
    color: #fecaca;
}
.choice:disabled {
    opacity: 0.4;
}
/* Something happens (user, 2026-11-27): a turning ring until the screen took the tap. */
.transfer {
    color: #facc15;
}
.transfer.late {
    color: #fca5a5;
}
.transfer-ring {
    display: inline-block;
    box-sizing: border-box;
    width: 14px;
    height: 14px;
    margin-right: 8px;
    vertical-align: -2px;
    border: 2px solid var(--c-line);
    border-top-color: #facc15;
    border-radius: 50%;
    animation: transfer-turn 0.8s linear infinite;
}
@keyframes transfer-turn {
    to {
        transform: rotate(360deg);
    }
}
@media (prefers-reduced-motion: reduce) {
    .transfer-ring {
        animation-duration: 2.4s;
    }
}
</style>
