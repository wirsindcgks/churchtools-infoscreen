<script setup lang="ts">
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { WIKI_CATEGORY_NAME } from '../../media/wiki';
import { useSetup } from './setup-context';

const { core } = useSetup();
const { demo, wikiCategory, createdWikiCategoryId, wikiBusy, wikiError, toggleWikiMenu } = core;
</script>

<template>
    <SettingsCard v-if="wikiCategory && !demo" data-testid="wiki-menu" :title="t.setup.wiki.heading" :text="t.setup.wiki.text(wikiCategory.name)" :more="[wikiCategory.id === createdWikiCategoryId ? t.setup.wiki.ownerCreated : t.setup.wiki.ownerForeign]">
        <p data-testid="wiki-menu-state">
            {{ t.setup.wiki.stateBefore }}
            <strong>{{ wikiCategory.inMenu === false ? t.setup.wiki.stateHidden : t.setup.wiki.stateShown }}</strong>.
        </p>
        <div class="actions">
            <button class="d-btn" type="button" :disabled="wikiBusy" data-testid="wiki-menu-toggle" @click="toggleWikiMenu">
                {{ wikiCategory.inMenu === false ? t.setup.wiki.showAgain : t.setup.wiki.hide }}
            </button>
        </div>
        <p v-if="wikiError" class="error" role="alert">{{ wikiError }}</p>
    </SettingsCard>
    <p v-else class="empty" data-testid="wiki-empty">
        <template v-if="demo">{{ t.setup.wiki.demo }}</template>
        <template v-else>{{ t.setup.wiki.missing(WIKI_CATEGORY_NAME) }}</template>
    </p>
</template>

<style scoped src="./settings-page.css"></style>
