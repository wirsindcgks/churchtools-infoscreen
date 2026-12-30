<script setup lang="ts">
/**
 * The running order of the service in the layout of the live view of ChurchTools (schema 1.61, Plan.md 118): "JETZT" and the
 * current point above, "DANN" and the next below, the countdown in a circle at the right with the total time and the delay
 * under it. What is current comes from the position on the server (`src/agenda/live.ts`); this view counts the seconds itself,
 * like the countdown block. Before the agenda is read it shows nothing; read, but nothing to follow, it says so and names the next event. With `layout: 'card'` the cards of `AgendaCard.vue` take over.
 */
import { computed } from 'vue';
import type { Block } from '../../model/schema';
import { themeOf } from '../context';
import { formatTime, formatWhen, textStyle } from '../format';
import { darkTiles } from '../theme';
import { tp } from '../../i18n/player';
import AgendaCard from './AgendaCard.vue';
import AgendaRing from './AgendaRing.vue';
import { useAgenda } from './use-agenda';

const props = defineProps<{ block: Extract<Block, { type: 'agenda' }> }>();
const { context, nowMs, display, circle, lateMinutes, left } = useAgenda(() => props.block);

const showCircle = computed(() => props.block.showCountdown && circle.value !== null);
const showDelay = computed(() => props.block.showDelay && lateMinutes.value !== null);
/** A block narrower than high stacks its parts: the point, the countdown in the middle, "Dann" at the bottom (user, 2026-11-13). */
const tall = computed(() => props.block.width < props.block.height);
const diameter = computed(() => (tall.value ? Math.min(props.block.height * 0.4, props.block.width * 0.75) : Math.min(props.block.height * 0.62, props.block.width * 0.34)));

/** The events of the calendars of the block, for the empty view: the next one, and whether one is on that has no agenda to follow. */
const events = computed(() => (context.agenda?.upcoming ?? []).filter((u) => props.block.calendarIds.includes(u.calendarId)));
const next = computed(() =>
    events.value.filter((u) => u.startMs > nowMs.value).reduce<(typeof events.value)[number] | null>((first, u) => (first === null || u.startMs < first.startMs ? u : first), null),
);
/** Without the list – it did not load yet – nothing is said about other events. */
const known = computed(() => context.agenda?.upcoming !== undefined);
const running = computed(() => events.value.some((u) => u.startMs <= nowMs.value && nowMs.value < u.endMs));
/**
 * The empty view of "Kacheln" stands on the surface of the cards and follows "Dunkle Kacheln": the text colour is chosen for the card,
 * straight on a black slide it was black on black (user, 2026-12-30).
 */
const onCard = computed(() => props.block.layout === 'card');
const emptyStyle = computed(() => ({ ...textStyle(props.block.style), ...darkTiles(props.block) }));
const clockStyle = computed(() => (onCard.value && props.block.dark ? {} : { color: themeOf(context).accent }));
/** The clock of the empty block runs with the stage's time. */
const clock = computed(() => formatTime(new Date(nowMs.value), context.timeZone));
</script>

<template>
    <AgendaCard v-if="display && block.layout === 'card'" :block="block" :display="display" :circle="circle" :late-minutes="lateMinutes" :left="left" />
    <div v-else-if="display" class="agenda" :class="{ 'agenda--tall': tall }" :style="textStyle(block.style)" data-testid="agenda">
        <div class="points">
            <div class="point">
                <div class="label" data-testid="agenda-now-label">{{ display.kind === 'soon' ? tp.agenda.soon : tp.agenda.now }}</div>
                <div class="title" data-testid="agenda-now">{{ display.title }}</div>
            </div>
            <div v-if="block.showNext && display.next !== null" class="point point--next">
                <div class="label" data-testid="agenda-next-label">{{ tp.agenda.next }}</div>
                <div class="title title--next" data-testid="agenda-next">{{ display.next }}</div>
            </div>
        </div>
        <div v-if="showCircle || showDelay" class="side">
            <AgendaRing v-if="showCircle && circle" :circle="circle" :left="left" :diameter="diameter" testid="agenda-circle" />
            <div v-if="showDelay && lateMinutes !== null" class="total">
                <span class="label">{{ tp.agenda.total }}</span>
                <span class="delay" :class="{ 'delay--late': lateMinutes > 0 }" data-testid="agenda-delay">{{ tp.agenda.delay(lateMinutes) }}</span>
            </div>
        </div>
    </div>
    <div v-else-if="context.agenda" class="empty" :class="{ 'empty--card': onCard }" :style="emptyStyle" data-testid="agenda-empty">
        <div v-if="block.showClock" class="clock" :style="clockStyle" data-testid="agenda-empty-clock">{{ clock }}</div>
        <div class="state" data-testid="agenda-empty-state">{{ running || !known ? tp.agenda.noAgenda : tp.agenda.noEvent }}</div>
        <div v-if="next" class="upcoming" data-testid="agenda-empty-next">
            <div class="label">{{ tp.agenda.nextEvent }}</div>
            <div class="when">{{ formatWhen(new Date(next.startMs), context.timeZone) }}</div>
            <div v-if="next.title" class="name">{{ next.title }}</div>
        </div>
        <div v-else-if="known && !running" class="soon" data-testid="agenda-empty-next">{{ tp.agenda.noneSoon }}</div>
    </div>
</template>

<style scoped>
/* Quiet on purpose: it says the screen works, not that something is wrong. The clock runs, the next event is named under it (Plan.md 123, 154). */
/*
 * The empty view sizes itself by the block, not only by its font: the font of a card block is set for "Jetzt", and the clock with the
 * next event would run out of a flat block (test, 2026-11-11). `cqh` is the height of the block; where a browser lacks it, the first
 * declaration stands.
 */
.empty {
    container-type: size;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    overflow: hidden;
    line-height: 1.15;
    text-align: center;
}
.empty--card {
    /* In a small block the text would touch the edge of the card. */
    box-sizing: border-box;
    padding: min(0.4em, 32px);
    border-radius: var(--isd-radius, 0.4em);
    background: var(--isd-card, transparent);
}
.clock {
    font-size: 2.2em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}
.state {
    max-width: 100%;
    font-size: 0.7em;
    font-weight: 600;
}
/* Centred under the clock whatever the alignment of the block says. */
.upcoming,
.soon {
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 100%;
    text-align: center;
}
.upcoming {
    margin-top: 0.5em;
}
.upcoming .label {
    font-size: 0.4em;
}
.when {
    margin-top: 0.2em;
    font-size: 0.9em;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.name {
    display: -webkit-box;
    max-width: 100%;
    overflow: hidden;
    font-size: 0.8em;
    overflow-wrap: anywhere;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
}
.soon {
    margin-top: 0.5em;
    font-size: 0.4em;
    opacity: 0.7;
}
@supports (font-size: 1cqh) {
    .clock {
        font-size: min(2.2em, 28cqh, 28cqw);
    }
    .state {
        font-size: min(0.7em, 11cqh, 7cqw);
    }
    .upcoming,
    .soon {
        margin-top: min(0.5em, 5cqh);
    }
    .upcoming .label {
        font-size: min(0.4em, 6cqh, 6cqw);
    }
    .when {
        margin-top: min(0.2em, 2cqh);
        font-size: min(0.9em, 14cqh, 9cqw);
    }
    .name {
        font-size: min(0.8em, 11cqh, 8cqw);
    }
    .soon {
        font-size: min(0.4em, 7cqh, 6cqw);
    }
}
.agenda {
    display: flex;
    align-items: stretch;
    gap: 0.8em;
    width: 100%;
    height: 100%;
    line-height: 1.15;
}
.points {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: space-between;
    min-width: 0;
}
.label {
    font-size: 0.4em;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.7;
}
.title {
    font-weight: 700;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
}
.title--next {
    font-size: 0.6em;
    font-weight: 600;
    opacity: 0.85;
    -webkit-line-clamp: 2;
    line-clamp: 2;
}
/*
 * Narrower than high (a quarter beside the song sheet): one column – the current point, the countdown in the middle, "Dann" at
 * the bottom. The title is sized by the width, so a long word is split rather than cut.
 */
.agenda--tall {
    container-type: inline-size;
    flex-direction: column;
    align-items: stretch;
}
.agenda--tall .points {
    display: contents;
}
.agenda--tall .side {
    flex: 1;
    order: 1;
}
.agenda--tall .point--next {
    order: 2;
}
.agenda--tall .title {
    font-size: min(1em, 16cqw);
    overflow-wrap: anywhere;
    hyphens: auto;
}
.agenda--tall .title--next {
    font-size: min(0.6em, 11cqw);
}
.side {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4em;
}
.total {
    display: flex;
    flex-direction: column;
    align-items: center;
}
.delay {
    font-size: 0.5em;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.delay--late {
    color: #e5484d;
}
</style>
