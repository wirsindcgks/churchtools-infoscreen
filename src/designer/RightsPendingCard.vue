<script setup lang="ts">
/**
 * The card that tells an administrator that „Rechte aktualisieren" has something to do (Plan.md 146): the dot at
 * „Einstellungen" alone is easily missed. Same reckoning as the dot (`setup/pending.ts`). It floats without blocking
 * the page, stays away in the settings themselves, and „Später" sends it off for the day in this browser.
 */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { t } from '../i18n/designer';
import { rightsPending, rightsSnoozed, snoozeRights } from '../setup/pending';
import { administrator } from './administrator';
import Icon from './Icon.vue';
import { vTip } from './tip';

const route = useRoute();
const show = computed(
    () => administrator.value === true && rightsPending.value && !rightsSnoozed.value && !String(route.name ?? '').startsWith('setup'),
);
</script>

<template>
    <aside v-if="show" class="rights-card" role="region" aria-labelledby="rights-card-title" data-testid="rights-card">
        <h2 id="rights-card-title"><Icon name="lock" :size="16" />{{ t.rightsCard.title }}</h2>
        <p>{{ t.rightsCard.text }}</p>
        <div class="actions">
            <RouterLink class="d-btn d-btn--primary" :to="{ name: 'setup-groups' }" data-testid="rights-card-open">{{ t.rightsCard.open }}</RouterLink>
            <button v-tip="t.rightsCard.laterHint" class="d-btn" type="button" data-testid="rights-card-later" @click="snoozeRights">{{ t.rightsCard.later }}</button>
        </div>
    </aside>
</template>

<style scoped>
/* Below the opened menu of the phone (1000), ChurchTools' own bar (1040) and the dialogs (1100). */
.rights-card {
    position: fixed;
    right: var(--d-space-5);
    bottom: calc(var(--d-space-5) + env(safe-area-inset-bottom));
    z-index: 900;
    box-sizing: border-box;
    width: min(360px, calc(100% - 2 * var(--d-space-3)));
    padding: var(--d-space-4);
    border: 1px solid var(--d-edge);
    border-radius: var(--d-radius-lg);
    background: var(--d-surface);
    box-shadow: var(--d-shadow);
}
h2 {
    display: flex;
    align-items: center;
    gap: var(--d-space-2);
    margin: 0 0 var(--d-space-2);
    font-size: 1.1em;
}
p {
    margin: 0 0 var(--d-space-4);
}
.actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--d-space-2);
}
@media (max-width: 48rem) {
    .rights-card {
        right: var(--d-space-3);
        bottom: calc(var(--d-space-3) + env(safe-area-inset-bottom));
    }
}
</style>
