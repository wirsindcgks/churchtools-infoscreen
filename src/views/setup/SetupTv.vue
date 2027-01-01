<script setup lang="ts">
import ScreenSettingsDialog from '../../designer/ScreenSettingsDialog.vue';
import SelectMenu from '../../designer/SelectMenu.vue';
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { useSetup } from './setup-context';

const { core, tv } = useSetup();
const { data, screens } = core;
const { configuringScreen, settingsAuthor, openScreenSettings, screenSettingsSaved, device, createTvAddress, copyTvAddress } = tv;
</script>

<template>
    <SettingsCard class="tv" data-testid="tv-address" :title="t.setup.tv.formTitle" :text="t.setup.tv.text" :more="t.setup.tv.detail">
        <p v-if="!screens.length" class="muted small">{{ t.setup.tv.noScreens }}</p>
        <form v-else class="tv-form" autocomplete="off" @submit.prevent="createTvAddress">
            <label class="d-field">
                {{ t.setup.tv.screen }}
                <SelectMenu
                    :model-value="device.slug"
                    :options="screens.map((screen) => ({ value: screen.slug, label: screen.name }))"
                    testid="tv-screen"
                    @update:model-value="device.slug = String($event)"
                />
            </label>
            <label class="d-field">
                {{ t.setup.tv.username }}
                <input
                    v-model="device.username"
                    type="text"
                    autocapitalize="off"
                    spellcheck="false"
                    autocomplete="off"
                    data-testid="tv-username"
                >
            </label>
            <label class="d-field">
                {{ t.setup.tv.password }}
                <input v-model="device.password" type="password" autocomplete="new-password" data-testid="tv-password">
            </label>
            <div class="actions tv-actions">
                <button
                    class="d-btn d-btn--primary"
                    type="submit"
                    :disabled="device.busy || !device.username.trim() || !device.password"
                    data-testid="tv-create"
                >
                    {{ t.setup.tv.create }}
                </button>
                <button class="d-btn" type="button" :disabled="!device.slug" data-testid="tv-screen-settings" @click="openScreenSettings">
                    {{ t.setup.tv.screenSettings }}
                </button>
                <span v-if="device.busy" class="muted">{{ t.setup.tv.signingIn }}</span>
            </div>
        </form>
        <p v-if="device.error" class="error" role="alert" data-testid="tv-error">{{ device.error }}</p>
        <div v-if="device.url" class="tv-result" data-testid="tv-result">
            <code class="url">{{ device.url }}</code>
            <button class="d-btn" type="button" data-testid="tv-copy" @click="copyTvAddress">
                {{ device.copied ? t.setup.tv.copied : t.setup.tv.copy }}
            </button>
            <p class="d-banner d-banner--warning small">
                <strong>{{ t.setup.tv.keyTitle }}</strong> {{ t.setup.tv.keyText(device.personId) }}
            </p>
        </div>
    </SettingsCard>
    <ScreenSettingsDialog
        v-if="configuringScreen && data.repository"
        :screen="configuringScreen"
        :repository="data.repository"
        :author="settingsAuthor ?? ''"
        @close="configuringScreen = null"
        @saved="screenSettingsSaved"
    />
</template>

<style scoped src="./settings-page.css"></style>
<style scoped>
.tv-form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
    gap: 12px;
    align-items: end;
}
.tv-actions {
    grid-column: 1 / -1;
    margin: 0;
}
.tv-result {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
}
.tv-result .url {
    overflow-wrap: anywhere;
    font-size: var(--d-size-sm);
}
.tv-result .d-banner {
    grid-column: 1 / -1;
}
</style>
