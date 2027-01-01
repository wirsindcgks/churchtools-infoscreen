<script setup lang="ts">
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { useSetup } from './setup-context';

const { forms } = useSetup();
const { internalCalendars, draftCalendars, RELEASED_CALENDARS_MAX, toggleReleasedCalendar } = forms.calendars;
</script>

<template>
    <!-- Plan.md 85 b: an administrator releases single non-public calendars for screens. -->
    <SettingsCard data-testid="screen-calendars" :title="t.setup.calendars.heading" :text="t.setup.calendars.lead" :more="t.setup.calendars.detail" :privacy="internalCalendars?.length ? { title: t.setup.services.privacyTitle, text: t.setup.calendars.privacy, ask: t.setup.calendars.privacyAsk } : undefined">
        <p v-if="!internalCalendars" class="empty">{{ t.common.loading }}</p>
        <p v-else-if="!internalCalendars.length" class="muted" data-testid="screen-calendars-none">{{ t.setup.calendars.none }}</p>
        <div v-else class="d-choices tiles">
            <label v-for="c in internalCalendars" :key="c.id" class="d-choice">
                <input
                    type="checkbox"
                    :checked="draftCalendars.includes(c.id)"
                    :disabled="!draftCalendars.includes(c.id) && draftCalendars.length >= RELEASED_CALENDARS_MAX"
                    data-testid="screen-calendar"
                    @change="toggleReleasedCalendar(c.id, ($event.target as HTMLInputElement).checked)"
                >
                <span class="d-choice-text">
                    <span>{{ c.name }}</span>
                    <small>{{ t.setup.calendars.notPublic }}</small>
                </span>
            </label>
        </div>
    </SettingsCard>
</template>

<style scoped src="./settings-page.css"></style>
