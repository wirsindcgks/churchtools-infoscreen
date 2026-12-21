<script setup lang="ts">
/**
 * Plan.md 140: leave out appointments that run or begin soon, so the block shows the one after them. A switch, and with it on the lead
 * to choose; a saved lead outside the list stays visible as its own entry.
 */
import { computed } from 'vue';
import { t } from '../../../i18n/designer';
import type { Block } from '../../../model/schema';
import type { SelectOption } from '../../SelectMenu.vue';
import SelectField from '../fields/SelectField.vue';
import ToggleField from '../fields/ToggleField.vue';
import { useBlockEdit } from '../use-block';

const props = defineProps<{ block: Extract<Block, { type: 'next-appointment' | 'appointment-list' }>; list?: boolean }>();
const { setBlock } = useBlockEdit(() => props.block);

const DEFAULT_LEAD = 120;
const LEADS = [15, 30, 60, 120, 180, 240, 360, 720];

const options = computed<SelectOption[]>(() => {
    const leads = props.block.skipSoonMinutes && !LEADS.includes(props.block.skipSoonMinutes) ? [...LEADS, props.block.skipSoonMinutes].sort((a, b) => a - b) : LEADS;
    return leads.map((minutes) => ({ value: minutes, label: t.inspector.skipSoonLead(minutes) }));
});
</script>

<template>
    <ToggleField
        :model-value="block.skipSoonMinutes !== undefined"
        :label="list ? t.inspector.skipSoonList : t.inspector.skipSoon"
        testid="skip-soon"
        @update:model-value="setBlock({ skipSoonMinutes: $event ? DEFAULT_LEAD : undefined })"
    />
    <SelectField
        v-if="block.skipSoonMinutes !== undefined"
        :model-value="block.skipSoonMinutes"
        :options="options"
        :label="list ? t.inspector.skipSoonMinutesList : t.inspector.skipSoonMinutes"
        testid="skip-soon-minutes"
        @update:model-value="setBlock({ skipSoonMinutes: Number($event) })"
    />
</template>
