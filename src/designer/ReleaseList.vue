<script setup lang="ts">
/** A list one adds to by a menu and takes from by a cross: the groups of the settings. */
import Icon from './Icon.vue';
import SelectMenu from './SelectMenu.vue';

defineProps<{
    label: string;
    placeholder: string;
    options: { value: number; label: string }[];
    chosen: { id: number; name: string }[];
    /** What stands there while nothing is chosen. */
    none: string;
    full: boolean;
    removeLabel: (name: string) => string;
    /** The stem of the test ids: `…-add`, `…-none`, `…-item`, `…-remove`. */
    testid: string;
}>();
const emit = defineEmits<{ add: [value: string | number]; remove: [id: number] }>();
</script>

<template>
    <label class="d-field">
        {{ label }}
        <SelectMenu :model-value="undefined" :options="options" :placeholder="placeholder" :disabled="!options.length || full" :testid="`${testid}-add`" @update:model-value="emit('add', $event)" />
    </label>
    <p v-if="!chosen.length" class="none" :data-testid="`${testid}-none`">{{ none }}</p>
    <ul v-else class="chosen">
        <li v-for="item in chosen" :key="item.id" :data-testid="`${testid}-item`">
            <span>{{ item.name }}</span>
            <button type="button" :aria-label="removeLabel(item.name)" :title="removeLabel(item.name)" :data-testid="`${testid}-remove`" @click="emit('remove', item.id)">
                <Icon name="close" :size="14" />
            </button>
        </li>
    </ul>
</template>

<style scoped>
.none {
    margin: 0;
    color: var(--d-text-muted);
}
.chosen {
    display: flex;
    flex-wrap: wrap;
    gap: var(--d-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
}
li {
    display: flex;
    align-items: center;
    min-width: 0;
    border: 1px solid var(--d-interactive);
    border-radius: var(--d-radius);
    background: var(--d-accent-pale);
}
li span {
    min-width: 0;
    padding: 6px 0 6px 12px;
    overflow-wrap: anywhere;
}
button {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: var(--d-radius);
    background: none;
    color: var(--d-text-muted);
    cursor: pointer;
}
button:hover {
    color: var(--d-danger-ink);
}
@media (pointer: coarse) {
    button {
        width: 44px;
        height: 44px;
    }
}
</style>
