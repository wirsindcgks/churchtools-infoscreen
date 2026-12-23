<script setup lang="ts">
/**
 * The card of every settings page, so that all of them read alike (user, 2026-12-23; AGENTS.md, "Ordnung in den
 * Einstellungen"): heading, a sentence, "Mehr dazu", what concerns privacy – then the choice, in the slot.
 */
import MoreInfo from './MoreInfo.vue';
import PrivacyNote from './PrivacyNote.vue';

defineProps<{
    title: string;
    text?: string;
    /** Behind "Mehr dazu", a paragraph each. */
    more?: readonly string[];
    privacy?: { title: string; text: string; ask: string };
}>();
</script>

<template>
    <section class="d-card card">
        <h2>{{ title }}</h2>
        <p v-if="text" class="text">{{ text }}</p>
        <slot name="text" />
        <MoreInfo v-if="more?.length" :texts="more" />
        <PrivacyNote v-if="privacy" v-bind="privacy" data-testid="privacy-note" />
        <slot />
    </section>
</template>

<style scoped>
.card {
    display: grid;
    /* One column that never grows with its content (a long address, a long name). */
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--d-space-3);
    padding: var(--d-space-5);
    scroll-margin-top: var(--d-space-4);
}
h2 {
    margin: 0;
    font-size: 1.15em;
    font-weight: var(--d-weight-heading);
}
.text {
    margin: 0;
}
@media (max-width: 40rem) {
    .card {
        padding: var(--d-space-4);
    }
}
</style>
