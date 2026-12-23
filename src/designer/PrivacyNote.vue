<script setup lang="ts">
/** What a release makes public, and whom to ask first (Plan.md 58): always visible, before the choice it is about. */
defineProps<{ title: string; text: string; ask: string }>();
</script>

<template>
    <div class="privacy-alert" role="note">
        <strong class="title">{{ title }}</strong>
        <p>{{ text }}</p>
        <p><strong>{{ ask }}</strong></p>
    </div>
</template>

<style scoped>
.privacy-alert {
    display: grid;
    gap: 6px;
    padding: 12px 16px;
    border: 1px solid var(--d-danger-line);
    border-left-width: 4px;
    border-radius: var(--d-radius);
    background: var(--d-danger-pale);
}
.title {
    color: var(--d-danger-ink);
}
p {
    margin: 0;
}
</style>
