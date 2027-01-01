<script setup lang="ts">
import BusyNote from '../../designer/BusyNote.vue';
import ReleaseList from '../../designer/ReleaseList.vue';
import SettingsCard from '../../designer/SettingsCard.vue';
import { t } from '../../i18n/designer';
import { GROUP_NAMES } from '../../setup/provision';
import { RELEASED_GROUPS_MAX } from './lists';
import { useSetup } from './setup-context';

const { core, forms } = useSetup();
const { data, demo, settingsLoaded, groups, selected, groupNameById, createdGroupIds, peopleGroupId, orphanPeopleId, assistant, settingsWritable, foreignGroups, createdTypeId, chosenTypeId, abilities, personFieldInfo, personFieldsFailed } = core;
const { releasableGroups, draftPeopleGroups, releasePeopleGroup, withdrawPeopleGroup, draftPersonFields, deviceReach, levelName, PERSON_FIELDS_MAX, personFieldRows, personFieldParts, togglePersonField, peopleOwn, addPeopleGroup, finishPeopleSetup } = forms.people;
</script>

<template>
    <!-- Plan.md 112, Stück 2a: an administrator releases existing groups for the block "Personen". -->
    <SettingsCard data-testid="people-groups" :title="t.setup.peopleGroups.heading" :text="t.setup.peopleGroups.lead" :more="t.setup.peopleGroups.detail" :privacy="{ title: t.setup.services.privacyTitle, text: t.setup.peopleGroups.privacy, ask: t.setup.peopleGroups.privacyAsk }">
        <p v-if="!settingsLoaded" class="empty">{{ t.common.loading }}</p>
        <template v-else>
            <ReleaseList
                :label="t.setup.peopleGroups.add"
                :placeholder="t.setup.peopleGroups.choose"
                :options="releasableGroups.map((g) => ({ value: g.id, label: g.name }))"
                :chosen="draftPeopleGroups.map((id) => ({ id, name: groupNameById(id) }))"
                :none="t.setup.peopleGroups.none"
                :full="draftPeopleGroups.length >= RELEASED_GROUPS_MAX"
                :remove-label="t.setup.peopleGroups.withdraw"
                testid="people-group"
                @add="releasePeopleGroup"
                @remove="withdrawPeopleGroup"
            />
        </template>
    </SettingsCard>

    <!-- Plan.md 112, Stück 3: person fields – the device reads up to its security level as a whole, the block shows only the ticked ones. -->
    <SettingsCard data-testid="person-fields" :title="t.setup.personFields.title" :text="t.setup.personFields.lead" :more="t.setup.personFields.detail" :privacy="{ title: t.setup.personFields.privacyTitle, text: t.setup.personFields.privacy, ask: t.setup.personFields.privacyAsk }">
        <p v-if="!settingsLoaded" class="empty">{{ t.common.loading }}</p>
        <template v-else>
            <p v-if="!personFieldsFailed && personFieldInfo" class="muted" data-testid="person-fields-reach">
                {{ deviceReach === undefined ? t.setup.personFields.reachUnknown : deviceReach === null ? t.setup.personFields.reachNone : t.setup.personFields.reach(levelName(deviceReach)) }}
            </p>
            <p v-if="personFieldsFailed" class="error" role="alert" data-testid="person-fields-failed">{{ t.setup.personFields.failed }}</p>
            <p v-else-if="!personFieldInfo" class="empty">{{ t.common.loading }}</p>
            <p v-else-if="!personFieldRows.length" class="muted" data-testid="person-fields-none">{{ t.setup.personFields.none }}</p>
            <div v-if="personFieldParts.open.length" class="d-choices tiles">
                <label v-for="row in personFieldParts.open" :key="row.key" class="d-choice">
                    <input
                        type="checkbox"
                        :checked="row.checked"
                        :disabled="!row.checked && draftPersonFields.length >= PERSON_FIELDS_MAX"
                        :data-testid="`person-field-${row.key}`"
                        @change="togglePersonField(row.key, ($event.target as HTMLInputElement).checked)"
                    >
                    <span class="d-choice-text">
                        <span>{{ row.name }}</span>
                        <small>{{ row.note }}</small>
                    </span>
                </label>
            </div>
            <details v-if="personFieldParts.closed.length" class="closed-fields" data-testid="person-fields-closed">
                <summary>{{ t.setup.personFields.closed(personFieldParts.closed.length) }}</summary>
                <ul>
                    <li v-for="row in personFieldParts.closed" :key="row.key">{{ row.name }} <span class="muted">– {{ row.note }}</span></li>
                </ul>
            </details>
        </template>
    </SettingsCard>

    <!-- Freiwillig, darum zuletzt: a group of the infoscreen's own, for member fields (Plan.md 112, #259). -->
    <SettingsCard v-if="settingsLoaded && !demo && (peopleGroupId === null || peopleOwn.ran)" data-testid="people-own" :title="t.setup.addPeople.heading" :text="t.setup.addPeople.optional" :more="t.setup.addPeople.detail">
        <template v-if="peopleGroupId === null && !demo">
            <p v-if="!createdGroupIds.length" class="muted" data-testid="people-own-needs-assistant">{{ t.setup.addPeople.needsAssistant }}</p>
            <template v-else-if="orphanPeopleId !== null">
                <p class="muted" data-testid="people-orphan">{{ t.setup.addPeople.finishHint }}</p>
                <div class="actions">
                    <button class="d-btn" type="button" :disabled="assistant.running || settingsWritable === false" data-testid="finish-people-group" @click="finishPeopleSetup">
                        {{ t.setup.addPeople.finishButton }}
                    </button>
                </div>
                <BusyNote v-if="assistant.running" :text="t.setup.groups.working" />
                <p v-if="settingsWritable === false" class="muted small" data-testid="people-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
            </template>
            <template v-else>
                <div class="actions">
                    <button
                        class="d-btn"
                        type="button"
                        :disabled="!assistant.allowed || settingsWritable === false || !data.catalog || assistant.running || selected.device === null || !createdGroupIds.includes(selected.device) || foreignGroups.length > 0 || (createdTypeId ?? chosenTypeId) === null || !abilities.create.allowed"
                        data-testid="add-people-group"
                        @click="addPeopleGroup"
                    >
                        {{ t.setup.addPeople.button }}
                    </button>
                </div>
                <BusyNote v-if="assistant.running" :text="t.setup.groups.working" />
                <p v-if="settingsWritable === false" class="muted small" data-testid="people-no-settings-right">{{ t.setup.groups.noSettingsRight }}</p>
            </template>
        </template>
        <ul v-if="peopleOwn.log.length" class="log" data-testid="people-own-log">
            <li v-for="(line, i) in peopleOwn.log" :key="i">{{ line }}</li>
        </ul>
        <p v-if="peopleOwn.error" class="error" role="alert" data-testid="people-own-error">{{ peopleOwn.error }}</p>
        <p v-if="peopleOwn.ran && !peopleOwn.error && peopleGroupId !== null" data-testid="people-own-done">{{ t.setup.groups.donePeople(groups.find((g) => g.id === peopleGroupId)?.name ?? GROUP_NAMES.people) }}</p>
    </SettingsCard>
</template>

<style scoped src="./settings-page.css"></style>
