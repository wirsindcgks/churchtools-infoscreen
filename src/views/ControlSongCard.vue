<script setup lang="ts">
/**
 * The song on the phone page, flat on the page (Plan.md 135 C, D, 137 B): its name and key in one row above (with a button to the right and
 * small chips below where the page puts them), the parts as tiles – the running one blue, with its step (Plan.md 159) – and a small
 * line under them (slot `foot`). It fills what is left of the middle; only the tiles roll, the running part is brought into view.
 */
import type { SheetSection } from '../agenda/songsheet';
import ControlSong from './ControlSong.vue';

defineProps<{
    title: string;
    songKey?: string;
    parts: SheetSection[];
    /** The part the screen shows, if it is one of this song. */
    active: number | null;
    disabled: boolean;
    /** Without the parts: the sheet is not there (yet) and the page says why. */
    hideParts?: boolean;
    /** One button per part, not per step (Plan.md 159). */
    grouped?: boolean;
}>();
const emit = defineEmits<{ choose: [section: number] }>();
</script>

<template>
    <section class="song-card" :class="{ fill: !hideParts }">
        <header class="song-head">
            <div class="song-name">
                <h2 class="song-title" data-testid="song-title">{{ title }}</h2>
                <span v-if="songKey" class="song-key" data-testid="song-key">{{ songKey }}</span>
            </div>
            <slot name="action" />
        </header>
        <slot name="sub" />
        <!-- Where there is room: the text of the song (`control-wide.css`). -->
        <slot name="text" />
        <div v-if="!hideParts" class="song-parts">
            <ul class="song-list">
                <ControlSong :title="title" :song-key="songKey" :parts="parts" :grouped="grouped" open bare :active="active" :disabled="disabled" @choose="(n) => emit('choose', n)" />
            </ul>
        </div>
        <slot name="foot" />
    </section>
</template>

<style scoped>
/* The card takes what is left; the grid is what rolls, so the parts stay in view as far as the window allows (user, 2026-11-27). */
.song-card {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
}
.song-card.fill {
    flex: 1 1 0;
}
.song-head {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px 12px;
}
/* As in the reading mode (ControlReader.vue): no break inside a word, the button goes to a row of its own instead. */
.song-name {
    flex: 1 1 min-content;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 12px;
}
.song-title {
    flex: 0 1 auto;
    /* Only a word wider than the whole row (beside the key) breaks. */
    min-width: 0;
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--c-text);
    overflow-wrap: break-word;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
/* Behind the title, quiet: "Halleluja · C". */
.song-key {
    flex: none;
    color: var(--c-faint);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
}
.song-key::before {
    content: '· ';
}
.song-parts {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
}
.song-list {
    list-style: none;
    margin: 0;
    padding: 0;
}
</style>
