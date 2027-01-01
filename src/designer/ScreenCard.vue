<script setup lang="ts">
/**
 * A screen on the start page, built after the group tiles of ChurchTools:
 * picture on top – the first slide of the playlist that runs now, as the TV
 * shows it – name and the facts below, one per line. The tile opens that playlist in
 * the editor; the rest is in the "…" menu.
 */
import { computed, ref } from 'vue';
import { t } from '../i18n/designer';
import { LOCALE } from '../i18n/player';
import { themeOf, useStageContext } from '../player/context';
import type { AlertDoc } from '../model/schema';
import { alertShown } from '../player/alert';
import { whenWords } from './alert-time';
import type { Arrival } from './alert-arrival';
import AlertThumb from './AlertThumb.vue';
import { OVERRIDE_MAX_MS } from '../player/schedule';
import type { ScreenOverview } from '../store/screen-repository';
import Icon from './Icon.vue';
import type { AliveState } from './alive';
import { lastEdited } from './last-edited';
import type { Running } from './running';
import { copyPlayerUrl } from './player-url';
import SlideThumb from './SlideThumb.vue';
import Tile from './Tile.vue';
import { vTip } from './tip';

/**
 * `admin`: configure and delete are the administrators' (Plan.md, F).
 * `running`: what the schedule shows now (Plan.md 17); without it, the default playlist.
 * `alive`: the sign of life (Plan.md 59); null while this person cannot see it – then the tile has no line for it.
 * `alert`: the immediate alert meant for this screen (Plan.md 160); it covers the picture while its time runs.
 * `arrival`: whether it is really there; null while this person cannot see the signs of life.
 */
const props = defineProps<{ overview: ScreenOverview; admin?: boolean; running?: Running; alive?: AliveState | null; alert?: AlertDoc | null; arrival?: Arrival | null }>();
const emit = defineEmits<{ remove: []; settings: []; rename: []; schedule: [] }>();

const screen = computed(() => props.overview.screen);
const context = useStageContext();
const covering = computed(() => (alertShown(props.alert, context.now, context.timeZone) ? props.alert : null));
/** Not there (yet): the tile says so and keeps the picture of the presentation. */
const notThere = computed(() => {
    if (!covering.value) return null;
    if (props.arrival === 'pending') return 'pending';
    return props.arrival === 'offline' || props.arrival === 'missing' ? 'missed' : null;
});
const alertLine = computed(() => {
    if (!covering.value) return null;
    if (notThere.value === 'pending') return { text: t.alert.tileSending, title: t.alert.tileSendingTip };
    if (notThere.value === 'missed') return { text: t.alert.tileMissed, title: t.alert.tileMissedTip };
    return { text: t.alert.tile(whenWords(covering.value.until, context.now, context.timeZone)), title: props.arrival === 'unknown' ? t.alert.tileUnknownTip : t.alert.tileTip };
});
/** When and by whom the screen or its schedule was last saved (Plan.md 66). */
const edited = computed(() => lastEdited(screen.value.updatedAt, screen.value.updatedBy, context.timeZone, t.home.card.screenChanged));
const portrait = computed(() => screen.value.stage.height > screen.value.stage.width);
/** The playlist the tile shows and opens. */
const shown = computed(() => {
    const id = props.running?.playlistId ?? screen.value.defaultPlaylistId;
    return props.overview.playlists[id] ?? props.overview.playlists[screen.value.defaultPlaylistId] ?? null;
});
/** A rule decides right now – the tile says so, since it shows another playlist than the default. */
const byRule = computed(() => (props.running?.ruleIndex ?? -1) >= 0);
/** The musicians override the schedule from the phone (Plan.md 125 D): what, until when, by whom. */
const rehearsal = computed(() => {
    const override = props.running?.override;
    if (!override || !shown.value) return null;
    // The player's end: never later than the limit after the choice, whatever `until` says.
    const end = Math.min(Date.parse(override.until), Date.parse(override.at) + OVERRIDE_MAX_MS);
    const until = new Intl.DateTimeFormat(LOCALE, { timeZone: context.timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(end));
    return t.home.card.rehearsal(shown.value.name, until, override.by);
});

const copied = ref(false);

/** Stays open for a moment to say "Kopiert", then closes. */
async function copy(close: () => void): Promise<void> {
    copied.value = await copyPlayerUrl(screen.value.slug);
    if (copied.value) setTimeout(() => ((copied.value = false), close()), 1200);
}

/** What the tile says about the schedule; the designers' part (Plan.md, Nächste Schritte 17). */
const scheduleLabel = computed(() => {
    const rules = screen.value.schedule.length;
    return rules ? t.home.card.rules(rules) : t.home.card.schedule;
});
</script>

<template>
    <Tile data-testid="screen-card" :menu-label="t.home.card.actionsFor(screen.name)" menu-testid="screen-menu">
        <template #media>
            <RouterLink
                class="open d-tile-media"
                :to="{ name: 'editor', params: { id: shown?.id ?? screen.defaultPlaylistId } }"
                :aria-label="t.home.card.edit(shown?.name ?? screen.name)"
                data-testid="open-editor"
            >
                <AlertThumb v-if="covering && !notThere" :alert="covering" :theme="themeOf(context)" :stage="screen.stage" />
                <SlideThumb v-else :slide="shown?.firstSlide ?? null" :stage="screen.stage" />
            </RouterLink>
        </template>
        <template #title>
            <RouterLink :to="{ name: 'editor', params: { id: shown?.id ?? screen.defaultPlaylistId } }" tabindex="-1">
                {{ screen.name || t.home.card.unnamed }}
            </RouterLink>
        </template>
        <template #menu="{ close }">
            <RouterLink
                role="menuitem"
                :to="{ name: 'player', query: { screen: screen.slug } }"
                target="_blank"
                data-testid="open-player"
                @click="close"
            >
                <Icon name="play" :size="16" /> {{ t.home.card.openPlayer }}
            </RouterLink>
            <button role="menuitem" type="button" data-testid="copy-address" @click="copy(close)">
                <Icon name="copy" :size="16" /> {{ copied ? t.home.card.copied : t.home.card.copy }}
            </button>
            <button role="menuitem" type="button" data-testid="screen-schedule-open" @click="close(); emit('schedule')">
                <Icon name="calendar" :size="16" /> {{ t.home.card.schedule }}
            </button>
            <button v-if="admin" role="menuitem" type="button" data-testid="screen-rename-open" @click="close(); emit('rename')">
                <Icon name="pencil" :size="16" /> {{ t.home.card.rename }}
            </button>
            <button v-if="admin" role="menuitem" type="button" data-testid="screen-settings-open" @click="close(); emit('settings')">
                <Icon name="settings" :size="16" /> {{ t.common.settings }}
            </button>
            <button v-if="admin" role="menuitem" type="button" class="danger" data-testid="delete-screen" @click="close(); emit('remove')">
                <Icon name="trash" :size="16" /> {{ t.common.delete }}
            </button>
        </template>
        <section v-if="alive" class="d-tile-section">
            <ul class="d-facts">
                <li v-tip="alive.title" data-testid="screen-alive" :data-alive="alive.kind">
                    <span class="alive-dot" :class="`is-${alive.kind}`" aria-hidden="true" />
                    <span>{{ alive.text }}</span>
                </li>
                <!-- Only when the player is not the installed one (Plan.md 111). -->
                <li
                    v-if="alive.software"
                    v-tip="alive.software.title"
                    class="alive-detail"
                    :class="{ 'is-notice': alive.software.notice, 'is-muted': alive.kind === 'offline' }"
                    data-testid="screen-alive-software"
                >
                    <Icon name="tv" :size="16" />
                    <span>{{ alive.software.text }}</span>
                </li>
                <!-- Only while the clock of the device is wrong (Plan.md 149). -->
                <li v-if="alive.clock" v-tip="alive.clock.title" class="alive-detail is-notice" data-testid="screen-alive-clock">
                    <Icon name="clock" :size="16" />
                    <span>{{ alive.clock.text }}</span>
                </li>
                <!-- Only while blocks fail on the screen (Plan.md 149). -->
                <li v-if="alive.faults" v-tip="alive.faults.title" class="alive-detail is-notice" data-testid="screen-alive-faults">
                    <Icon name="info" :size="16" />
                    <span>{{ alive.faults.text }}</span>
                </li>
                <!-- Only while it lacks the rights for the events of "Ablauf" and "Liedblatt" (Plan.md 156). -->
                <li v-if="alive.rights" v-tip="alive.rights.title" class="alive-detail is-notice" data-testid="screen-alive-rights">
                    <Icon name="calendar" :size="16" />
                    <span>{{ alive.rights.text }}</span>
                </li>
            </ul>
        </section>
        <section class="d-tile-section">
            <ul class="d-facts">
                <li>
                    <Icon name="id" :size="16" />
                    <code v-tip="t.home.card.addressTitle(screen.slug)">{{ screen.slug }}</code>
                </li>
                <li v-tip="portrait ? t.common.portrait : t.common.landscape">
                    <Icon :name="portrait ? 'portrait' : 'landscape'" :size="16" />
                    {{ portrait ? t.common.portrait : t.common.landscape }}
                </li>
            </ul>
        </section>
        <section class="d-tile-section">
            <ul class="d-facts">
                <li v-if="alertLine" v-tip="alertLine.title" class="alert-line" data-testid="screen-alert">
                    <Icon name="megaphone" :size="16" />
                    <span>{{ alertLine.text }}</span>
                </li>
                <li v-if="rehearsal" v-tip="t.home.card.rehearsalTitle(shown?.slideCount ?? 0)" class="by-rule" data-testid="screen-playlist">
                    <Icon name="list" :size="16" />
                    <span data-testid="screen-rehearsal">{{ rehearsal }}</span>
                </li>
                <li
                    v-else
                    v-tip="byRule ? t.home.card.byRuleTitle(shown?.slideCount ?? 0) : t.home.card.defaultTitle(shown?.slideCount ?? 0)"
                    :class="{ 'by-rule': byRule }"
                    data-testid="screen-playlist"
                >
                    <Icon name="list" :size="16" />
                    <span>
                        {{ shown?.name ?? t.common.playlistMissing }}
                        <span v-if="byRule" class="now-tag" data-testid="screen-running">{{ t.home.card.now }}</span>
                    </span>
                </li>
                <!-- The state of the presentation on the TV sits with the presentation (Plan.md 111). -->
                <li
                    v-if="alive?.content"
                    v-tip="alive.content.title"
                    class="alive-detail"
                    :class="{ 'is-notice': alive.content.notice, 'is-muted': alive.kind === 'offline' }"
                    data-testid="screen-alive-content"
                >
                    <Icon name="rotate" :size="16" />
                    <span>{{ alive.content.text }}</span>
                </li>
                <li>
                    <button
                        v-tip="screen.schedule.length ? t.home.card.scheduleTitle : t.home.card.scheduleCreateTitle"
                        class="schedule-link"
                        type="button"
                        data-testid="open-schedule"
                        @click="emit('schedule')"
                    >
                        <Icon name="calendar" :size="16" />
                        {{ scheduleLabel }}
                    </button>
                </li>
            </ul>
        </section>
        <template v-if="edited" #foot>
            <ul class="d-facts">
                <li v-if="edited.when" v-tip="edited.whenTitle!" data-testid="screen-edited-at">
                    <Icon name="clock" :size="16" />
                    <span>{{ edited.when }}</span>
                </li>
                <li v-if="edited.by" v-tip="edited.byTitle!" data-testid="screen-edited-by">
                    <Icon name="person" :size="16" />
                    <span>{{ edited.by }}</span>
                </li>
            </ul>
        </template>
    </Tile>
</template>

<style scoped>
.open:focus-visible {
    outline: 2px solid var(--d-accent);
    outline-offset: 2px;
}
.d-tile-title a {
    color: inherit;
    text-decoration: none;
}
.alive-dot {
    flex: none;
    width: 0.65em;
    height: 0.65em;
    /* Centred in the 16 px of an icon, so the text lines up with the lines below (Plan.md 76). */
    margin: 0.4em calc((16px - 0.65em) / 2) 0;
    border-radius: 50%;
    background: var(--d-text-muted);
}
.alive-dot.is-online {
    background: var(--d-success);
}
.alive-dot.is-offline {
    background: var(--d-danger);
}
.alive-detail.is-notice {
    margin-left: -6px;
    padding: 0 6px;
    border-radius: var(--d-radius);
    background: var(--d-warning-pale);
    box-shadow: inset 0 0 0 1px var(--d-warning-line);
    color: var(--d-warning-ink);
}
/* A notice is not dimmed: it should stand out, also for a screen that is offline (user, 2026-12-02). */
.alive-detail.is-muted:not(.is-notice) {
    opacity: 0.6;
}
.d-facts > .alert-line {
    color: var(--d-danger-ink);
    font-weight: var(--d-weight-button);
}
.by-rule {
    color: var(--d-text);
    font-weight: var(--d-weight-normal);
}
.now-tag {
    padding: 0 6px;
    border-radius: 999px;
    background: var(--d-success);
    color: var(--d-accent-text);
    font-size: 0.85em;
    font-weight: var(--d-weight-normal);
}
.schedule-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 2em;
    margin: -0.3em -0.4em;
    padding: 0 0.4em;
    border: 0;
    border-radius: var(--d-radius);
    background: none;
    color: var(--d-accent-strong);
    font: inherit;
    cursor: pointer;
}
.schedule-link:hover {
    background: var(--d-accent-pale);
    text-decoration: underline;
}
</style>
