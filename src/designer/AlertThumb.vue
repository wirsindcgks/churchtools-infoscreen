<script setup lang="ts">
/**
 * The immediate alert as a picture (Plan.md 160), drawn by the player's own component. With `stage` it keeps the screen's
 * format, letterboxed in a 16:9 box like a slide; without, it fills whatever box it is given.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { AlertDoc, ThemeDoc } from '../model/schema';
import AlertView from '../player/AlertView.vue';
import StageView from '../player/StageView.vue';
import { fitThumb } from '../player/stage';

const props = defineProps<{ alert: AlertDoc; theme: ThemeDoc; stage?: { width: number; height: number } }>();

const box = ref<HTMLElement | null>(null);
const size = ref({ width: 0, height: 0 });
const drawn = computed(() => props.stage ?? { width: 1920, height: Math.round((1920 * size.value.height) / (size.value.width || 1)) });
const fit = computed(() => fitThumb(size.value, drawn.value));

let observer: ResizeObserver | null = null;
onMounted(() => {
    observer = new ResizeObserver(([entry]) => {
        if (entry) size.value = { width: entry.contentRect.width, height: entry.contentRect.height };
    });
    if (box.value) observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <!-- A picture: the words stand beside it, so nothing of it is read out. -->
    <div ref="box" class="alert-thumb" :class="{ 'alert-thumb--framed': stage }" aria-hidden="true" data-testid="alert-thumb">
        <StageView v-if="size.width && size.height" :width="drawn.width" :height="drawn.height" :fit="fit">
            <AlertView :alert="alert" :theme="theme" :width="drawn.width" :height="drawn.height" />
        </StageView>
    </div>
</template>

<style scoped>
.alert-thumb {
    position: relative;
    overflow: hidden;
    width: 100%;
    height: 100%;
    pointer-events: none;
}
.alert-thumb--framed {
    height: auto;
    aspect-ratio: 16 / 9;
    background: var(--d-screen);
}
</style>
