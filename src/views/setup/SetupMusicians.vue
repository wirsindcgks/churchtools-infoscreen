<script setup lang="ts">
import BusyNote from '../../designer/BusyNote.vue';
import { controlUrl } from '../../designer/player-url';
import QrCode from '../../designer/QrCode.vue';
import ReleaseList from '../../designer/ReleaseList.vue';
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { GROUP_NAMES } from '../../setup/provision';
import { RELEASED_GROUPS_MAX } from './lists';
import { useSetup } from './setup-context';

const { core, forms } = useSetup();
const { data, demo, settingsLoaded, screens, groupNameById, createdGroupIds, musicianGroupId, hasControlCategory, settingsWritable, assistant, foreignGroups, createdTypeId, chosenTypeId, abilities } = core;
const { personsAllowed, musicianMembers, musicianRun, draftMusicianSources, bandChoices, addBandGroup, removeBandGroup, addMusicianGroup, draftRehearsalScreens, draftRehearsalPlaylists, draftClickScreens, rehearsalPlaylists, releasedNoSheet, toggled, mayTick, musicianCopied, copyControlAddress } = forms.musicians;
</script>

<template>
    <p v-if="!settingsLoaded" class="empty">{{ t.common.loading }}</p>
    <p v-else-if="demo" class="muted">{{ t.setup.plan.demo }}</p>
    <template v-else>
        <SettingsCard data-testid="musicians" :title="t.setup.musicians.who" :text="t.setup.musicians.lead" :more="t.setup.musicians.detail(musicianGroupId === null ? GROUP_NAMES.musician : groupNameById(musicianGroupId))">
            <p v-if="personsAllowed === false" class="muted" data-testid="musician-by-hand">{{ t.setup.musicians.byHand }}</p>
            <ReleaseList
                v-else
                :label="t.setup.musicians.add"
                :placeholder="t.setup.musicians.choose"
                :options="bandChoices.map((g) => ({ value: g.id, label: g.name }))"
                :chosen="draftMusicianSources.map((id) => ({ id, name: groupNameById(id) }))"
                :none="t.setup.musicians.none"
                :full="draftMusicianSources.length >= RELEASED_GROUPS_MAX"
                :remove-label="t.setup.musicians.withdraw"
                testid="musician-source"
                @add="addBandGroup"
                @remove="removeBandGroup"
            />
            <p v-if="musicianGroupId !== null && musicianMembers" class="muted small" data-testid="musician-members">
                {{ musicianMembers.length ? t.setup.musicians.members(musicianMembers) : t.setup.musicians.noMembers }}
            </p>
            <template v-if="musicianGroupId === null">
                <p v-if="!createdGroupIds.length" class="muted" data-testid="musician-needs-assistant">{{ t.setup.musicians.needsAssistant }}</p>
                <div v-else class="actions">
                    <button
                        class="d-btn d-btn--primary"
                        type="button"
                        :disabled="!assistant.allowed || settingsWritable === false || !data.catalog || data.controlCategoryId === null || assistant.running || foreignGroups.length > 0 || (createdTypeId ?? chosenTypeId) === null || !abilities.create.allowed"
                        data-testid="add-musician-group"
                        @click="addMusicianGroup"
                    >
                        {{ t.setup.musicians.button }}
                    </button>
                </div>
                <BusyNote v-if="assistant.running" :text="t.setup.groups.working" />
                <p v-if="settingsWritable === false" class="muted small" data-testid="musician-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
            </template>
            <ul v-if="musicianRun.log.length" class="log" data-testid="musician-log">
                <li v-for="(line, i) in musicianRun.log" :key="i">{{ line }}</li>
            </ul>
            <p v-if="musicianRun.error" class="error" role="alert" data-testid="musician-error">{{ musicianRun.error }}</p>
        </SettingsCard>

        <!-- Without the group nobody steers: the rest of the page waits for it. -->
        <p v-if="musicianGroupId === null" class="muted" data-testid="musician-rest-waits">{{ t.setup.musicians.restWaits }}</p>
        <template v-else>
            <SettingsCard data-testid="musician-screens" :title="t.setup.musicians.what" :more="t.setup.musicians.whatDetail">
                <template #text>
                    <ul class="meanings">
                        <li><strong>{{ t.setup.musicians.rehearsal.title }}:</strong> {{ t.setup.musicians.rehearsal.lead }}</li>
                        <li><strong>{{ t.setup.musicians.click.title }}:</strong> {{ t.setup.musicians.click.lead }}</li>
                    </ul>
                </template>
                <p v-if="!hasControlCategory" class="muted small" data-testid="rehearsal-needs-control">{{ t.setup.musicians.needsControl }}</p>
                <p v-else-if="settingsWritable === false" class="muted small" data-testid="rehearsal-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
                <h3>{{ t.setup.musicians.screens }}</h3>
                <p v-if="!screens.length" class="muted">{{ t.setup.tv.noScreens }}</p>
                <ul v-else class="screen-rows">
                    <li v-for="screen in screens" :key="screen.id" role="group" :aria-label="screen.name" data-testid="musician-screen">
                        <span class="screen-name">{{ screen.name }}</span>
                        <label>
                            <input
                                type="checkbox"
                                :checked="draftRehearsalScreens.includes(screen.id)"
                                :disabled="!mayTick(draftRehearsalScreens, screen.id)"
                                data-testid="rehearsal-screen"
                                @change="draftRehearsalScreens = toggled(draftRehearsalScreens, screen.id, ($event.target as HTMLInputElement).checked)"
                            >
                            {{ t.setup.musicians.rehearsal.title }}
                        </label>
                        <label>
                            <input
                                type="checkbox"
                                :checked="draftClickScreens.includes(screen.id)"
                                :disabled="!mayTick(draftClickScreens, screen.id)"
                                data-testid="click-screen"
                                @change="draftClickScreens = toggled(draftClickScreens, screen.id, ($event.target as HTMLInputElement).checked)"
                            >
                            {{ t.setup.musicians.click.title }}
                        </label>
                    </li>
                </ul>
                <h3>{{ t.setup.musicians.rehearsal.playlists }}</h3>
                <p v-if="!rehearsalPlaylists" class="muted" data-testid="rehearsal-playlists-loading">{{ t.setup.musicians.rehearsal.playlistsLoading }}</p>
                <p v-else-if="!rehearsalPlaylists.length" class="muted" data-testid="rehearsal-playlists-none-available">{{ t.setup.musicians.rehearsal.playlistsNoneAvailable }}</p>
                <div v-else class="d-choices tiles">
                    <label v-for="playlist in rehearsalPlaylists" :key="playlist.id" class="d-choice">
                        <input
                            type="checkbox"
                            :checked="draftRehearsalPlaylists.includes(playlist.id)"
                            :disabled="!mayTick(draftRehearsalPlaylists, playlist.id)"
                            data-testid="rehearsal-playlist"
                            @change="draftRehearsalPlaylists = toggled(draftRehearsalPlaylists, playlist.id, ($event.target as HTMLInputElement).checked)"
                        >
                        {{ playlist.name }}
                    </label>
                </div>
                <p v-for="name in releasedNoSheet" :key="name" class="d-banner d-banner--warning" role="status" data-testid="rehearsal-no-sheet">{{ t.setup.musicians.rehearsal.noSheet(name) }}</p>
            </SettingsCard>

            <SettingsCard :title="t.setup.musicians.address" :text="t.setup.musicians.addressNote" data-testid="musician-address">
                <div class="control-address">
                    <div class="control-address-text">
                        <code class="url">{{ controlUrl() }}</code>
                        <button class="d-btn" type="button" data-testid="musician-copy" @click="copyControlAddress">
                            {{ musicianCopied ? t.setup.musicians.copied : t.setup.musicians.copy }}
                        </button>
                    </div>
                    <QrCode :value="controlUrl()" :size="140" :label="t.controlQr.codeLabel" class="control-qr" />
                </div>
            </SettingsCard>
        </template>
    </template>
</template>

<style scoped src="./settings-page.css"></style>
<style scoped>
/* A screen a row: its name, then what the musicians may do there. */
.screen-rows {
    margin: 0;
    padding: 0;
    border: 1px solid var(--d-divider);
    border-radius: var(--d-radius);
    list-style: none;
}
.screen-rows li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0 var(--d-space-5);
    padding: var(--d-space-1) var(--d-space-3);
}
.screen-rows li + li {
    border-top: 1px solid var(--d-divider);
}
.screen-name {
    overflow-wrap: anywhere;
}
.screen-rows label {
    display: flex;
    align-items: center;
    gap: var(--d-space-2);
    min-height: 40px;
    cursor: pointer;
}
.screen-rows label:has(> input:disabled) {
    cursor: default;
    opacity: 0.55;
}
.screen-rows input {
    margin: 0;
}
@media (max-width: 40rem) {
    .screen-rows li {
        grid-template-columns: auto minmax(0, 1fr);
        padding: var(--d-space-3) var(--d-space-3) var(--d-space-1);
    }
    .screen-name {
        grid-column: 1 / -1;
        font-weight: var(--d-weight-heading);
    }
}
/* The address of the phone page (Plan.md 121 E3): text and button, the code beside them, on a phone below. */
.control-address {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--d-space-3) var(--d-space-5);
    align-items: start;
}
.control-address-text {
    display: grid;
    justify-items: start;
    gap: var(--d-space-3);
}
.control-address .url {
    overflow-wrap: anywhere;
}
@media (max-width: 40rem) {
    .control-address {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
