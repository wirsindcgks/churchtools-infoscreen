<script setup lang="ts">
/**
 * The running immediate alert at the top of "Hinweise" (Plan.md 160): what it looks like, until when, who sent it and where
 * it stands – and on which screens it has really arrived. Gone as soon as its time is up.
 */
import { computed } from 'vue';
import { t } from '../i18n/designer';
import type { AlertDoc, ScreenDoc, ThemeDoc } from '../model/schema';
import { alertShown } from '../player/alert';
import { wallTime } from '../player/banner';
import type { ArrivalSummary } from './alert-arrival';
import { minutesLeft, whenWords } from './alert-time';
import AlertThumb from './AlertThumb.vue';
import Icon from './Icon.vue';

/** `arrival`: null while the signs of life cannot be read – then the card says nothing about it. */
const props = defineProps<{ alert: AlertDoc | null; theme: ThemeDoc; timeZone: string; now: Date; screens: ScreenDoc[]; arrival?: ArrivalSummary | null }>();
const emit = defineEmits<{ edit: []; end: [] }>();

const running = computed(() => (alertShown(props.alert, props.now, props.timeZone) ? props.alert : null));
const until = computed(() => (running.value ? t.alert.until(whenWords(running.value.until, props.now, props.timeZone)) : ''));
const left = computed(() => (running.value ? t.alert.left(minutesLeft(running.value.until, props.now, props.timeZone)) : ''));
const sent = computed(() => {
    const doc = running.value;
    if (!doc?.updatedAt) return doc?.updatedBy ?? '';
    const when = whenWords(wallTime(new Date(doc.updatedAt), props.timeZone), props.now, props.timeZone);
    return doc.updatedBy ? `${doc.updatedBy}, ${when}` : when;
});
const names = computed(() =>
    (running.value?.screenIds ?? []).flatMap((id) => props.screens.find((s) => s.id === id)?.name ?? []).join(', '),
);
/** A line each for the screens that do not show it, as far as one can tell. */
const trouble = computed(() =>
    (['offline', 'missing', 'unknown'] as const).flatMap((state) => {
        const who = props.arrival?.names[state] ?? [];
        return who.length ? [{ state, text: t.alert.notThere[state](who.join(', ')) }] : [];
    }),
);
</script>

<template>
    <section v-if="running" class="alert-card" :class="{ urgent: running.look === 'urgent' }" data-testid="alert-card">
        <div class="preview">
            <AlertThumb class="picture" :alert="running" :theme="theme" />
        </div>
        <div class="facts">
            <span class="badge" :class="{ 'badge--urgent': running.look === 'urgent' }">
                <Icon name="megaphone" :size="14" /> {{ t.alert.running }}
            </span>
            <h2>{{ running.title }}</h2>
            <ul class="d-facts">
                <li data-testid="alert-card-until"><Icon name="clock" :size="16" /><span>{{ until }}, {{ left }}</span></li>
                <li data-testid="alert-card-sent"><Icon name="person" :size="16" /><span>{{ sent }}</span></li>
                <li v-if="arrival?.total" data-testid="alert-card-arrived">
                    <Icon name="check" :size="16" /><span>{{ t.alert.arrived(arrival.arrived, arrival.total, arrival.names.pending.length > 0) }}</span>
                </li>
                <li class="screens" data-testid="alert-card-screens"><Icon name="tv" :size="16" /><span>{{ names || t.common.onNoScreen }}</span></li>
                <li v-for="line in trouble" :key="line.state" class="screens" :class="line.state" :data-testid="`alert-card-${line.state}`">
                    <Icon name="tv" :size="16" /><span>{{ line.text }}</span>
                </li>
            </ul>
            <div class="actions">
                <button class="d-btn" type="button" data-testid="alert-edit" @click="emit('edit')">
                    <Icon name="pencil" :size="16" /> {{ t.alert.change }}
                </button>
                <button class="d-btn d-btn--danger" type="button" data-testid="alert-end" @click="emit('end')">
                    <Icon name="close" :size="16" /> {{ t.alert.end }}
                </button>
            </div>
        </div>
    </section>
</template>

<style scoped>
.alert-card {
    display: grid;
    grid-template-columns: 340px minmax(0, 1fr);
    overflow: hidden;
    border: 1px solid var(--d-divider);
    border-radius: var(--d-radius-lg);
    background: var(--d-surface);
    box-shadow: var(--d-shadow-card);
}
.alert-card.urgent {
    border-color: var(--d-danger-line);
}
.preview {
    position: relative;
    min-height: calc(340px * 9 / 16);
}
.picture {
    position: absolute;
    inset: 0;
}
.facts {
    display: grid;
    justify-items: start;
    align-content: center;
    gap: var(--d-space-2);
    padding: var(--d-space-4) var(--d-space-5);
}
h2 {
    margin: 0;
    font-size: 1.15em;
    overflow-wrap: anywhere;
}
.badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--d-accent-pale);
    color: var(--d-text);
    font-size: var(--d-size-sm);
    font-weight: var(--d-weight-button);
}
.badge--urgent {
    background: #b3141c;
    color: #fff;
}
/* Until when and who in one line, the screens in their own – so the card is no higher than its picture. */
.facts .d-facts {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 4px 20px;
}
.facts .d-facts > .screens {
    flex-basis: 100%;
    overflow-wrap: anywhere;
}
.facts .d-facts > .offline,
.facts .d-facts > .missing {
    color: var(--d-danger-ink);
}
.facts .d-facts > .unknown {
    color: var(--d-text-muted);
}
.actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--d-space-2);
}
@media (max-width: 48rem) {
    .alert-card {
        grid-template-columns: minmax(0, 1fr);
    }
    .preview {
        min-height: 0;
        aspect-ratio: 16 / 9;
    }
    .facts {
        justify-items: stretch;
    }
    .badge {
        justify-self: start;
    }
    /* No wrapping here: in a column, WebKit would put the screens beside the other lines and out of the card. */
    .facts .d-facts {
        flex-flow: column nowrap;
    }
    .facts .d-facts > .screens {
        flex-basis: auto;
    }
    .actions > * {
        flex: 1;
        justify-content: center;
    }
}
</style>
