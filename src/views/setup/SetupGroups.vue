<script setup lang="ts">
import BusyNote from '../../designer/BusyNote.vue';
import Icon from '../../designer/Icon.vue';
import SelectMenu from '../../designer/SelectMenu.vue';
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { groupChecks } from '../../setup/checks';
import { GROUP_NAMES } from '../../setup/provision';
import { useSetup, type Side } from './setup-context';

const { core, checks: { checks, busy }, actions: { runAssistant, updateRights, openRemoveSetup }, forms } = useSetup();
const { groups, selected, error, createdGroupIds, peopleGroupId, groupName, assistant, plan, planProblem, foreignGroups, wikiMissing, abilities, abilityHint, settingsWritable, chosenTypeId, groupTypes } = core;
const { groupOptions, choose } = forms.groups;

const SYMBOL = { ok: '✓', warn: '!', fail: '✗', info: 'i' } as const;
const SIDES: { side: Side; title: string; purpose: string }[] = [
    {
        side: 'designer',
        title: t.setup.groups.designer.title,
        purpose: t.setup.groups.designer.purpose,
    },
    {
        side: 'device',
        title: t.setup.groups.device.title,
        purpose: t.setup.groups.device.purpose,
    },
];
</script>

<template>
    <SettingsCard class="assistant" data-testid="assistant" :title="t.setup.groups.assistant" :text="createdGroupIds.length ? t.setup.groups.done(groupName('designer'), groupName('device')) : t.setup.groups.fresh" :more="createdGroupIds.length ? t.setup.groups.doneDetail : t.setup.groups.freshDetail">
        <template v-if="createdGroupIds.length">
            <p v-if="peopleGroupId !== null" data-testid="people-group-hint">{{ t.setup.groups.donePeople(groups.find((g) => g.id === peopleGroupId)?.name ?? GROUP_NAMES.people) }}</p>
            <div class="actions">
                <button
                    class="d-btn d-btn--primary"
                    type="button"
                    :disabled="!assistant.allowed || !plan || assistant.running || !abilities.refresh.allowed || settingsWritable === false"
                    data-testid="update-rights"
                    @click="updateRights"
                >
                    {{ t.setup.groups.updateRights }}
                </button>
                <button class="d-btn d-btn--danger" type="button" :disabled="assistant.running || !abilities.remove.allowed || settingsWritable === false" data-testid="remove-setup" @click="openRemoveSetup">
                    {{ t.setup.groups.removeSetup }}
                </button>
            </div>
            <BusyNote v-if="assistant.running" :text="t.setup.groups.working" data-testid="assistant-busy" />
            <p v-for="button in (['refresh', 'remove'] as const).filter((b) => abilityHint(b))" :key="button" class="muted small" :data-testid="`ability-hint-${button}`">
                {{ abilityHint(button) }}
            </p>
            <p v-if="settingsWritable === false" class="muted small" data-testid="no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
        </template>
        <template v-else>
            <p v-if="planProblem" class="muted">{{ planProblem }}</p>
            <p v-else-if="foreignGroups.length" class="d-banner d-banner--warning">
                {{ t.setup.groups.foreign(foreignGroups.map((g) => `„${g.name}"`).join(' und ')) }}
            </p>
            <details v-if="plan" class="plan">
                <summary>{{ t.setup.groups.whatHappens }}</summary>
                <div v-for="group in plan" :key="group.key">
                    <strong>{{ group.name }}</strong> – {{ t.setup.groups.allRoles }}
                    <ul>
                        <li v-for="grant in group.grants" :key="`${grant.authId}`">{{ grant.label }}</li>
                    </ul>
                </div>
                <p v-if="wikiMissing" class="muted small">{{ t.setup.groups.wikiWillBeCreated }}</p>
            </details>
            <label class="d-field">
                {{ t.setup.groups.type }}
                <SelectMenu
                    :model-value="chosenTypeId ?? undefined"
                    :options="(groupTypes ?? []).map((type) => ({ value: type.id, label: type.name }))"
                    :placeholder="t.setup.groups.pleaseChoose"
                    testid="group-type"
                    @update:model-value="chosenTypeId = Number($event) || null"
                />
            </label>
            <p v-if="groupTypes === null" class="muted small">{{ t.setup.groups.typesFailed }}</p>
            <p v-else class="muted small">{{ t.setup.groups.typeRecommended }}</p>
            <div class="actions">
                <button
                    class="d-btn d-btn--primary"
                    type="button"
                    data-testid="run-assistant"
                    :disabled="!assistant.allowed || !plan || foreignGroups.length > 0 || assistant.running || chosenTypeId === null || !abilities.create.allowed || settingsWritable === false"
                    @click="runAssistant"
                >
                    {{ t.setup.groups.create }}
                </button>
            </div>
            <BusyNote v-if="assistant.running" :text="t.setup.groups.working" data-testid="assistant-busy" />
            <p v-if="abilityHint('create')" class="muted small" data-testid="ability-hint-create">{{ abilityHint('create') }}</p>
            <p v-if="settingsWritable === false" class="muted small" data-testid="no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
        </template>
        <ul v-if="assistant.log.length" class="log" data-testid="assistant-log">
            <li v-for="(line, i) in assistant.log" :key="i">{{ line }}</li>
        </ul>
        <p v-if="assistant.error" class="error" role="alert">{{ assistant.error }}</p>
    </SettingsCard>

    <div class="sides">
        <SettingsCard v-for="{ side, title, purpose } in SIDES" :key="side" :title="title" :text="purpose" :more="[t.setup.groups[side].detail, t.setup.groups.noSuitable, t.setup.groups.checkNote]" :data-testid="`setup-${side}`">
            <label class="d-field">
                {{ t.setup.groups.group }}
                <SelectMenu
                    :model-value="selected[side] ?? ''"
                    :options="groupOptions"
                    :testid="`group-${side}`"
                    @update:model-value="choose(side, String($event))"
                />
            </label>
            <p v-if="!groups.length && !error" class="muted">{{ t.setup.groups.loadingGroups }}</p>
            <p v-if="busy[side]" class="muted">{{ t.setup.groups.checking }}</p>
            <div v-else-if="checks[side]" class="checks" :data-testid="`checks-${side}`">
                <details
                    v-for="group in groupChecks(checks[side]!)"
                    :key="group.category"
                    :class="`check-group check-group--${group.level}`"
                    data-testid="check-group"
                    :data-category="group.category"
                >
                    <summary>
                        <span class="check-group-head">
                            <span :class="`check--${group.level}`">
                                <span class="symbol" aria-hidden="true">{{ SYMBOL[group.level] }}</span>
                            </span>
                            <strong>{{ group.title }}</strong>
                            <span class="check-group-summary muted">{{ group.summary }}</span>
                            <Icon name="chevron-down" :size="14" class="chevron" />
                        </span>
                    </summary>
                    <ul class="check-list">
                        <li v-for="(c, i) in group.checks" :key="i" :class="`check--${c.level}`">
                            <span class="symbol" aria-hidden="true">{{ SYMBOL[c.level] }}</span>
                            <span>
                                {{ c.text }}
                                <small v-if="c.detail" class="muted">{{ c.detail }}</small>
                            </span>
                        </li>
                    </ul>
                </details>
            </div>
        </SettingsCard>
    </div>
</template>

<style scoped src="./settings-page.css"></style>
<style scoped>
.sides {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
    gap: var(--d-space-4);
}
.checks {
    margin: 4px 0 0;
}
.check-group {
    border-top: 1px solid var(--d-divider);
}
.check-group:last-child {
    border-bottom: 1px solid var(--d-divider);
}
.check-group summary {
    display: grid;
    gap: 4px;
    min-height: 44px;
    padding: 8px 0;
    list-style: none;
    cursor: pointer;
}
.check-group summary::-webkit-details-marker {
    display: none;
}
.check-group summary:focus-visible {
    outline: 2px solid var(--d-accent);
    outline-offset: 2px;
}
.check-group-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-height: 28px;
}
.check-group-summary {
    margin-left: auto;
    font-size: var(--d-size-sm);
}
.check-group .chevron {
    color: var(--d-text-muted);
    transition: transform 0.15s;
}
.check-group:not([open]) .chevron {
    transform: rotate(-90deg);
}
.check-list {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.check-list {
    padding: 0 0 12px;
}
.check-list li {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr);
    gap: 6px;
    align-items: start;
    overflow-wrap: anywhere;
}
.check-list small {
    display: block;
}
.symbol {
    display: inline-grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    color: #fff;
    font-size: 12px;
    font-weight: var(--d-weight-normal);
}
.check--ok .symbol {
    background: var(--d-success);
}
.check--warn .symbol {
    background: var(--d-warning);
}
.check--fail .symbol {
    background: var(--d-danger);
}
.check--info .symbol {
    background: var(--d-text-muted);
}
</style>
