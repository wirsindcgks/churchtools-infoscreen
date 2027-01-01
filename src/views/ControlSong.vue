<script setup lang="ts">
/** One song on the phone page of the musicians (Plan.md 121 E): its name and key, opened with a button for each of its parts. */
import { computed, nextTick, useTemplateRef, watch } from 'vue';
import { partTiles, type PartTile, type SheetSection } from '../agenda/songsheet';
import { t } from '../i18n/designer';

const props = defineProps<{
    title: string;
    songKey?: string;
    parts: SheetSection[];
    open: boolean;
    /** The part the screen shows, if it is a part of this song. */
    active: number | null;
    shown?: boolean;
    played?: boolean;
    disabled: boolean;
    /** Only the parts: the rehearsal page sets the title as its own heading (Plan.md 121, "Proben"). */
    bare?: boolean;
    /** One button per part, not per step: the monitor shows fewer than four lines (Plan.md 159). */
    grouped?: boolean;
}>();
const emit = defineEmits<{ toggle: []; choose: [section: number] }>();
const root = useTemplateRef<HTMLElement>('root');

// The running part stays in view when the list rolls (Plan.md 135).
watch(
    () => props.active,
    async (part) => {
        if (part === null) return;
        await nextTick();
        root.value?.querySelector('.part.active')?.scrollIntoView?.({ block: 'nearest' });
    },
    { immediate: true },
);

/** The buttons lead to the first step of their part; the parts outside the flow stand apart below (Plan.md 121 H). */
const buttons = computed(() => partTiles(props.parts, props.grouped ?? false).map((part) => ({ part, n: part.first })));
const isActive = (tile: PartTile) => props.active !== null && props.active >= tile.first && props.active <= tile.last;
/** Where the running part has several steps: which of them the screen shows ("1 von 2"). */
const stepOf = (tile: PartTile) => (isActive(tile) && tile.last > tile.first ? t.control.nowOf(props.active! - tile.first + 1, tile.last - tile.first + 1) : null);
const inFlow = computed(() => buttons.value.filter(({ part }) => !part.extra));
const outside = computed(() => buttons.value.filter(({ part }) => part.extra));
</script>

<template>
    <li ref="root" class="control-song" :class="{ shown, played }">
        <button v-if="!bare" type="button" class="song" :aria-expanded="open" @click="emit('toggle')">
            <span>{{ title }}</span>
            <span v-if="songKey" class="key">{{ songKey }}</span>
        </button>
        <template v-if="open">
            <p v-if="!parts.length" class="note">{{ t.control.noSheet }}</p>
            <template v-else>
                <div class="parts">
                    <button
                        v-for="{ part, n } in inFlow"
                        :key="n"
                        type="button"
                        class="part"
                        :class="{ active: isActive(part) }"
                        :aria-current="isActive(part) || undefined"
                        :disabled="disabled"
                        @click="emit('choose', n)"
                    >
                        <span class="name" :class="{ single: stepOf(part) }">{{ part.label || t.control.part(n + 1) }}</span>
                        <span v-if="stepOf(part)" class="step" data-testid="part-step">{{ stepOf(part) }}</span>
                    </button>
                </div>
                <template v-if="outside.length">
                    <p class="note small">{{ t.control.notInFlow }}</p>
                    <div class="parts">
                        <button
                            v-for="{ part, n } in outside"
                            :key="n"
                            type="button"
                            class="part"
                            :class="{ active: isActive(part) }"
                            :aria-current="isActive(part) || undefined"
                            :disabled="disabled"
                            @click="emit('choose', n)"
                        >
                            <span class="name" :class="{ single: stepOf(part) }">{{ part.label || t.control.part(n + 1) }}</span>
                            <span v-if="stepOf(part)" class="step" data-testid="part-step">{{ stepOf(part) }}</span>
                        </button>
                    </div>
                </template>
            </template>
        </template>
    </li>
</template>

<style scoped>
.control-song {
    display: grid;
    gap: 8px;
}
p {
    margin: 0;
}
.note {
    color: var(--c-muted);
}
.small {
    font-size: 0.8em;
}
button {
    min-height: 56px;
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
.song {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 0 14px;
    text-align: left;
}
.shown > .song {
    border-color: var(--c-accent-2);
}
/* Played songs stay in their place, pale but still to be tapped – for a song sung again. */
.played > .song {
    opacity: 0.45;
}
.key {
    color: var(--c-muted);
    font-variant-numeric: tabular-nums;
}
/* Tiles (Plan.md 137 B): two columns, flat, 68 px; the running one blue. */
.parts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}
.part {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 68px;
    min-height: 68px;
    padding: 6px 8px;
    border: 0;
    border-radius: 14px;
    background: var(--c-band);
    font-size: 20px;
    line-height: 1.2;
    overflow: hidden;
}
.name {
    max-width: 100%;
    overflow: hidden;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}
/* The step takes the second line. */
.name.single {
    -webkit-line-clamp: 1;
}
.step {
    margin-top: 2px;
    font-size: 13px;
    font-weight: 400;
    opacity: 0.85;
    font-variant-numeric: tabular-nums;
}
.part.active {
    background: var(--c-accent-fill);
    font-weight: 600;
}
</style>
