<script setup lang="ts">
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { useSetup } from './setup-context';

const { forms } = useSetup();
const { serviceList, servicesFailed, draftServices, ALLOWED_SERVICES_MAX, toggleAllowedService } = forms.services;
</script>

<template>
    <SettingsCard data-testid="allowed-services" :title="t.setup.services.heading" :text="t.setup.services.lead" :more="t.setup.services.detail" :privacy="{ title: t.setup.services.privacyTitle, text: t.setup.services.privacy, ask: t.setup.services.privacyAsk }">
        <p v-if="servicesFailed" class="error" role="alert" data-testid="allowed-services-failed">
            {{ t.setup.services.failed }}
        </p>
        <p v-else-if="!serviceList" class="empty">{{ t.common.loading }}</p>
        <p v-else-if="!serviceList.length" class="muted" data-testid="allowed-services-none">
            {{ t.setup.services.none }}
        </p>
        <div v-else class="d-choices tiles">
            <label v-for="s in serviceList" :key="s.id" class="d-choice">
                <input
                    type="checkbox"
                    :checked="draftServices.includes(s.id)"
                    :disabled="!draftServices.includes(s.id) && draftServices.length >= ALLOWED_SERVICES_MAX"
                    data-testid="allowed-service"
                    @change="toggleAllowedService(s.id, ($event.target as HTMLInputElement).checked, $event.target as HTMLInputElement)"
                >
                {{ s.name }}
            </label>
        </div>
    </SettingsCard>
</template>

<style scoped src="./settings-page.css"></style>
