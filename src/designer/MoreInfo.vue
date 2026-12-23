<script setup lang="ts">
/** "Mehr dazu": the finer points under a short text, for whoever wants them – folded at first. */
import { t } from '../i18n/designer';

defineProps<{ texts: readonly string[] }>();
</script>

<template>
    <details class="more-info">
        <summary>{{ t.setup.more }}</summary>
        <p v-for="text in texts" :key="text">{{ text }}</p>
    </details>
</template>

<style scoped>
summary {
    width: fit-content;
    color: var(--d-accent);
    cursor: pointer;
}
p {
    margin: var(--d-space-2) 0 0;
    color: var(--d-text-muted);
}
@media (pointer: coarse) {
    summary {
        padding: 10px 0;
    }
}
</style>
