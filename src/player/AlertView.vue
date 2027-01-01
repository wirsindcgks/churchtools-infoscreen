<script setup lang="ts">
/**
 * The immediate alert (schema 1.79, Plan.md 160): title and text over the whole stage, opaque. Two looks: `urgent` in a
 * fixed red, `note` in the colours of the design. Purely drawn from its props, so that the designer can preview it.
 * Every size follows the shorter side of the stage; title and text shrink together until both fit.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { AlertDoc, ThemeDoc } from '../model/schema';
import { fontStack } from './fonts';

const props = defineProps<{ alert: AlertDoc; theme: ThemeDoc; width: number; height: number }>();

/** Below this a word too wide for the line is broken rather than everything made smaller still. */
const MIN_WHOLE_WORDS = 0.5;

const unit = computed(() => Math.min(props.width, props.height) / 100);
const urgent = computed(() => props.alert.look === 'urgent');
const style = computed(() => ({
    '--unit': `${unit.value}px`,
    fontFamily: fontStack(props.theme.font),
    background: urgent.value ? '#b3141c' : props.theme.background,
    color: urgent.value ? '#fff' : props.theme.text,
    '--mark': urgent.value ? '#fff' : props.theme.accent,
}));
/** A title alone may be larger than one with a text below it. */
const titleUnits = computed(() => (props.alert.text ? 13 : 19));

const root = ref<HTMLElement | null>(null);
const body = ref<HTMLElement | null>(null);

function fits(scale: number): boolean {
    const view = root.value;
    const content = body.value;
    if (!view || !content) return true;
    view.style.setProperty('--fit', String(scale));
    const padding = 2 * 7 * unit.value;
    const wide = [...content.children].some((child) => child.scrollWidth > child.clientWidth + 1);
    return !wide && content.offsetHeight <= view.clientHeight - padding + 1;
}

/** The largest scale up to 1 at which everything fits; the last call of {@link fits} leaves it set. */
function largest(): number {
    if (fits(1)) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        if (fits(middle)) low = middle;
        else high = middle;
    }
    fits(low);
    return low;
}

function fit(): void {
    const view = root.value;
    if (!view) return;
    view.classList.remove('alert--break');
    if (largest() >= MIN_WHOLE_WORDS) return;
    view.classList.add('alert--break');
    largest();
}

let resize: ResizeObserver | undefined;
onMounted(() => {
    fit();
    if (typeof ResizeObserver !== 'undefined' && root.value) {
        resize = new ResizeObserver(fit);
        resize.observe(root.value);
    }
    // Fonts arrive after the first measure – the church's own ones even later than `ready`.
    void document.fonts?.ready.then(fit);
    document.fonts?.addEventListener('loadingdone', fit);
});
onBeforeUnmount(() => {
    resize?.disconnect();
    document.fonts?.removeEventListener('loadingdone', fit);
});
watch(
    () => [props.alert, props.theme, props.width, props.height],
    () => void nextTick(fit),
);
</script>

<template>
    <div ref="root" class="alert" :style="style" data-testid="alert" role="alert">
        <div v-if="!urgent" class="bar" />
        <div ref="body" class="body">
            <!-- The paths of `megaphone` and `info` in `../designer/Icon.vue`, here with a finer line. -->
            <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
                <template v-if="urgent">
                    <path d="M3 10v4h3l7 4V6l-7 4H3z" />
                    <path d="M6 14v3a1 1 0 0 0 1 1h1v-4" />
                    <path d="M15 9.5a3 3 0 0 1 0 5" />
                    <path d="M18 7a6.5 6.5 0 0 1 0 10" />
                </template>
                <template v-else>
                    <circle cx="12" cy="12" r="8.5" />
                    <path d="M12 11v5" />
                    <path d="M12 7.8v.2" />
                </template>
            </svg>
            <h1 class="title" :style="{ '--size': titleUnits }">{{ alert.title }}</h1>
            <p v-if="alert.text" class="text">{{ alert.text }}</p>
        </div>
    </div>
</template>

<style scoped>
.alert {
    position: absolute;
    inset: 0;
    z-index: 40;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: calc(7 * var(--unit)) calc(8 * var(--unit));
    overflow: hidden;
    text-align: center;
}
.bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: calc(2.4 * var(--unit));
    background: var(--mark);
}
.body {
    display: flex;
    flex-direction: column;
    gap: calc(3.2 * var(--unit));
}
.mark {
    align-self: center;
    flex: none;
    width: calc(15 * var(--unit));
    height: calc(15 * var(--unit));
    fill: none;
    stroke: var(--mark);
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.title,
.text {
    margin: 0;
    text-wrap: balance;
    hyphens: auto;
}
.title {
    font-size: calc(var(--size) * var(--unit) * var(--fit, 1));
    font-weight: 700;
    line-height: 1.08;
}
.text {
    font-size: calc(5.6 * var(--unit) * var(--fit, 1));
    font-weight: 400;
    line-height: 1.3;
    white-space: pre-line;
}
.alert--break .title,
.alert--break .text {
    overflow-wrap: anywhere;
}
</style>
