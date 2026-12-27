<script setup lang="ts">
/** A day and a time, as the church's wall time `YYYY-MM-DDTHH:mm`; empty = none. Taken over once both are there. */
import { useId } from 'vue';
import { useEdit } from '../edit';
import FieldRow from './FieldRow.vue';

defineProps<{ modelValue: string | undefined; label: string; testid?: string }>();
const emit = defineEmits<{ 'update:modelValue': [string | undefined] }>();

const id = useId();
const edit = useEdit();
</script>

<template>
    <FieldRow :label="label" :for="id" stacked>
        <input
            :id="id"
            type="datetime-local"
            :value="modelValue ?? ''"
            :aria-label="label"
            :data-testid="testid"
            @change="emit('update:modelValue', ($event.target as HTMLInputElement).value || undefined)"
            @focus="edit.onFocus"
            @blur="edit.onBlur"
        >
    </FieldRow>
</template>
