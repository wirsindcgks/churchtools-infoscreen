<script setup lang="ts">
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { useSetup } from './setup-context';

const { core, forms } = useSetup();
const { resourceTypes, roomTypeMissing } = core;
const { roomTypesFailed, draftRoomTypes, toggleRoomType } = forms.rooms;
</script>

<template>
    <!-- Plan.md 86: not every church has the resource type "Raum"; an administrator chooses which types are rooms. -->
    <SettingsCard data-testid="room-types" :title="t.setup.rooms.heading" :text="t.setup.rooms.lead" :more="t.setup.rooms.detail">
        <p v-if="roomTypesFailed && !resourceTypes" class="error" role="alert" data-testid="room-types-failed">{{ t.setup.rooms.failed }}</p>
        <p v-else-if="!resourceTypes" class="empty">{{ t.common.loading }}</p>
        <p v-else-if="!resourceTypes.length" class="muted" data-testid="room-types-none">{{ t.setup.rooms.none }}</p>
        <template v-else>
            <p v-if="roomTypeMissing" class="d-banner d-banner--warning" role="note" data-testid="room-types-missing">{{ t.setup.rooms.missing }}</p>
            <div class="d-choices tiles">
                <label v-for="type in resourceTypes" :key="type.id" class="d-choice">
                    <input
                        type="checkbox"
                        :checked="draftRoomTypes.includes(type.id)"
                        data-testid="room-type"
                        @change="toggleRoomType(type.id, ($event.target as HTMLInputElement).checked)"
                    >
                    <span class="d-choice-text">
                        <span>{{ type.name }}</span>
                        <small>{{ type.resources.length ? type.resources.join(', ') : t.setup.rooms.empty }}</small>
                    </span>
                </label>
            </div>
        </template>
    </SettingsCard>
</template>

<style scoped src="./settings-page.css"></style>
