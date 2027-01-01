<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import Icon, { type IconName } from '../../designer/Icon.vue';
import { t } from '../../i18n/designer';
import { useSetup } from './setup-context';

/** The cards of the settings, each with a mark that says how things stand. */
const { core, checks: { checks, busy }, forms } = useSetup();
const { data, demo, settingsLoaded, selected, wikiCategory, resourceTypes, roomTypeIds, roomTypeMissing, releasedCalendars, releasedPeopleGroups, musicianGroupId, musicianSourceGroupIds } = core;
const { allowedServices } = forms.services;
const { roomTypesKnown } = forms.rooms;
const { internalCalendars } = forms.calendars;

type CardStatus = { tone: 'ok' | 'warn' | 'neutral'; text: string };

/**
 * The mark on the card "Gruppen und Rechte", from the checks the page runs on arrival anyway – no request of
 * its own. Nothing while they run (a mark that changes would jump), and nothing in the demo, which has no groups.
 */
const groupsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value || demo.value) return null;
    if (selected.designer === null && selected.device === null) return { tone: 'neutral', text: word.notSet };
    if (busy.designer || busy.device) return null;
    if ((selected.designer !== null && !checks.designer) || (selected.device !== null && !checks.device)) return null;
    const problems = [...(checks.designer ?? []), ...(checks.device ?? [])].filter((c) => c.level === 'fail' || c.level === 'warn').length;
    if (problems) return { tone: 'warn', text: word.toCheck(problems) };
    if (selected.designer === null || selected.device === null) return { tone: 'warn', text: word.groupMissing };
    return { tone: 'ok', text: word.allWell };
});

/** The services released so far, from the settings read on arrival. */
const servicesStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value) return null;
    const n = allowedServices.value.length;
    return n ? { tone: 'warn', text: word.released(n) } : { tone: 'neutral', text: word.noneReleased };
});

/** Which resource types count as rooms; a warning where none does. */
const roomsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!roomTypesKnown.value || !resourceTypes.value) return null;
    if (roomTypeMissing.value) return { tone: 'warn', text: word.noRoomType };
    const names = resourceTypes.value.filter((type) => roomTypeIds.value.includes(type.id)).map((type) => type.name);
    if (!names.length) return { tone: 'neutral', text: word.noResources };
    return { tone: 'ok', text: names.length === 1 ? names[0]! : word.roomTypes(names.length) };
});

/** How many internal calendars are released; nothing to decide where all are public. */
const calendarsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value || !internalCalendars.value) return null;
    if (!internalCalendars.value.length) return { tone: 'neutral', text: word.allPublic };
    const n = releasedCalendars.value.length;
    return n ? { tone: 'warn', text: word.released(n) } : { tone: 'neutral', text: word.noneReleased };
});

/** How many existing groups are released for the block "Personen"; "Infoscreen-People" needs no release. */
const peopleGroupsStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value) return null;
    const n = releasedPeopleGroups.value.length;
    return n ? { tone: 'warn', text: word.released(n) } : { tone: 'neutral', text: word.noneReleased };
});

/** How many band groups feed the musicians' group; "Nicht eingerichtet" without the group. */
const musiciansStatus = computed<CardStatus | null>(() => {
    const word = t.setup.overview.status;
    if (!settingsLoaded.value) return null;
    if (musicianGroupId.value === null) return { tone: 'neutral', text: word.notSet };
    return { tone: 'ok', text: word.bands(musicianSourceGroupIds.value.length) };
});

/** The cards of the overview, each to a page of its own; the wiki card only where there is an area (as before). */
const overviewCards = computed(() => {
    const wiki = settingsLoaded.value && wikiCategory.value && !demo.value;
    const cards: { key: string; route: string; icon: IconName; title: string; intro: string; status: CardStatus | null; dim?: boolean }[] = [
        { key: 'groups', route: 'setup-groups', icon: 'lock', title: t.setup.groups.title, intro: t.setup.groups.intro, status: groupsStatus.value },
        { key: 'tv', route: 'setup-tv', icon: 'link', title: t.setup.tv.title, intro: t.setup.tv.intro, status: null },
    ];
    if (wiki) {
        cards.push({ key: 'wiki', route: 'setup-wiki', icon: 'image', title: t.setup.wiki.title, intro: t.setup.wiki.intro, status: { tone: 'ok', text: t.setup.overview.status.done } });
    }
    cards.push({ key: 'services', route: 'setup-services', icon: 'person', title: t.setup.services.title, intro: t.setup.services.intro, status: servicesStatus.value });
    cards.push({ key: 'rooms', route: 'setup-rooms', icon: 'door', title: t.setup.rooms.title, intro: t.setup.rooms.intro, status: roomsStatus.value });
    cards.push({ key: 'calendars', route: 'setup-calendars', icon: 'calendar', title: t.setup.calendars.title, intro: t.setup.calendars.intro, status: calendarsStatus.value });
    cards.push({ key: 'people', route: 'setup-people', icon: 'people', title: t.setup.peopleGroups.title, intro: t.setup.peopleGroups.intro, status: peopleGroupsStatus.value });
    // The musicians steer the song sheet: the card opens where a sheet is shown or the group exists already (Plan.md 121 E3);
    // before that it stands dimmed with its reason, so the function is not mistaken for missing.
    if (settingsLoaded.value && !demo.value) {
        const open = data.songsheetInUse || musicianGroupId.value !== null;
        cards.push({
            key: 'musicians',
            route: 'setup-musicians',
            icon: 'music',
            title: t.setup.musicians.title,
            intro: open ? t.setup.musicians.intro : t.setup.musicians.waiting,
            status: open ? musiciansStatus.value : null,
            dim: !open,
        });
    }
    return cards;
});

/** The cards under three headings: set up once, needed per screen, released for the screens. */
const overviewSections = computed(() => {
    const words = t.setup.overview.sections;
    return [
        { key: 'setup', title: words.setup, keys: ['groups', 'wiki'] },
        { key: 'screens', title: words.screens, keys: ['tv', 'musicians'] },
        { key: 'shown', title: words.shown, keys: ['services', 'rooms', 'calendars', 'people'] },
    ].map(({ key, title, keys }) => ({ key, title, cards: overviewCards.value.filter((card) => keys.includes(card.key)) }));
});
</script>

<template>
    <section v-for="section in overviewSections" :key="section.key" class="cards" :aria-labelledby="`cards-${section.key}`" :data-testid="`settings-section-${section.key}`">
        <h2 :id="`cards-${section.key}`" class="cards-title">{{ section.title }}</h2>
        <component
            :is="card.dim ? 'div' : RouterLink"
            v-for="card in section.cards"
            :key="card.key"
            class="d-card settings-card"
            :class="{ 'settings-card--dim': card.dim }"
            :to="card.dim ? undefined : { name: card.route }"
            :aria-disabled="card.dim || undefined"
            :data-testid="`settings-card-${card.key}`"
        >
            <span class="settings-card-icon"><Icon :name="card.icon" :size="20" /></span>
            <span class="settings-card-body">
                <h3>{{ card.title }}</h3>
                <p class="muted">{{ card.intro }}</p>
            </span>
            <span
                v-if="card.status"
                class="status"
                :class="`status--${card.status.tone}`"
                :data-testid="`settings-status-${card.key}`"
            >
                <Icon v-if="card.status.tone === 'ok'" name="check" :size="12" />
                {{ card.status.text }}
            </span>
            <Icon v-if="!card.dim" name="forward" class="settings-card-forward" />
        </component>
    </section>
</template>

<style scoped src="./settings-page.css"></style>
<style scoped>
/* One column of whole rows: symbol, title and sentence, the mark, the arrow. */
.cards {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--d-space-3);
}
.cards + .cards {
    margin-top: var(--d-space-3);
}
.cards-title {
    margin: 0;
    color: var(--d-text-muted);
    font-size: 1em;
    font-weight: var(--d-weight-heading);
}
.settings-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--d-space-3) var(--d-space-4);
    padding: var(--d-space-4) var(--d-space-5);
    color: inherit;
    text-decoration: none;
    transition: box-shadow var(--d-transition);
}
.settings-card:hover {
    box-shadow: var(--d-shadow-card-hover);
}
/* A card whose function waits for something else (Plan.md 121): visible, but neither link nor hover. */
.settings-card--dim {
    opacity: 0.55;
}
.settings-card--dim:hover {
    box-shadow: none;
}
.settings-card-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--d-radius-lg);
    background: var(--d-accent-pale);
    color: var(--d-accent);
}
.settings-card-body {
    display: grid;
    flex: 1;
    gap: var(--d-space-1);
    min-width: 0;
}
.settings-card-body h3 {
    margin: 0;
    font-size: 1.15em;
    font-weight: var(--d-weight-heading);
}
.settings-card-body p {
    margin: 0;
}
.settings-card-forward {
    flex: none;
    color: var(--d-text-muted);
}
/* A phone has no room for the mark beside the words: it stands under them. */
@media (max-width: 40rem) {
    .settings-card {
        grid-template-columns: auto minmax(0, 1fr) auto;
        padding: var(--d-space-4);
    }
    .settings-card-icon {
        grid-row: 1 / span 2;
    }
    .settings-card .status {
        grid-column: 2;
        grid-row: 2;
        justify-self: start;
    }
    .settings-card-forward {
        grid-column: 3;
        grid-row: 1 / span 2;
    }
}
/* The mark beside a card's title: calm green, amber where names go public or something waits, grey otherwise. */
.status {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: var(--d-size-sm);
    font-weight: var(--d-weight-normal);
}
.status--ok {
    background: color-mix(in oklab, var(--d-success) 16%, var(--d-surface));
    color: color-mix(in oklab, var(--d-success) 55%, var(--d-text));
}
.status--warn {
    background: var(--d-warning-pale);
    color: color-mix(in oklab, var(--d-warning) 35%, var(--d-text));
}
.status--neutral {
    background: var(--d-workspace);
    color: var(--d-text-muted);
}
</style>
