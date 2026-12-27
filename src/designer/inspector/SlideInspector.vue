<script setup lang="ts">
/**
 * The inspector while no block is chosen: the slide (name, duration, whether it shows, background) and the playlist
 * (Plan.md 79, B2). The background is one segment, "Farbe · Verlauf · Bild".
 */
import { computed, ref, watch } from 'vue';
import { t } from '../../i18n/designer';
import { th } from '../../i18n/help';
import type { Fill, SlideLayout } from '../../model/schema';
import { bannerShown } from '../../player/banner';
import { useStageContext } from '../../player/context';
import { sizedImageUrl } from '../../player/format';
import { slideSeconds } from '../../player/paging';
import { slidePhase } from '../../player/slide-time';
import { useEditorStore } from '../editor-store';
import { fillOfKind } from '../fill-kind';
import FillEditor from '../FillEditor.vue';
import { useGeneralHelp } from '../help/register';
import Icon from '../Icon.vue';
import InspectorDivider from '../InspectorDivider.vue';
import InspectorSection from '../InspectorSection.vue';
import { slideTimeText } from '../slide-time';
import { useInspectorContext } from './context';
import { useEdit } from './edit';
import DateTimeField from './fields/DateTimeField.vue';
import MediaField from './fields/MediaField.vue';
import NumberField from './fields/NumberField.vue';
import SegmentField from './fields/SegmentField.vue';
import SelectField from './fields/SelectField.vue';
import TextField from './fields/TextField.vue';
import TileField from './fields/TileField.vue';
import ToggleField from './fields/ToggleField.vue';
import { readSplit, splitTiles, splitValue } from './layouts';
import { vTip } from '../tip';

const editor = useEditorStore();
/** The preview's stage context: paged lists report their page count there. */
const stage = useStageContext();
const context = useInspectorContext();
const slide = computed(() => editor.slide);
// The designer shows what the TV shows (Plan.md 38): named only while it still runs.
const bannerRunning = computed(() => bannerShown(editor.draft?.playlist.banner, stage.now, stage.timeZone));

/** Field edits are gestures: all keystrokes in one field are one undo step. */
const edit = useEdit();

/** The other playlists showing the current slide, as one line; empty for an unlinked slide (Plan.md 49). */
const linkedNames = computed(() =>
    editor.slide
        ? editor
              .linkedIn(editor.slide.id)
              .map((p) => p.name)
              .join(', ')
        : '',
);

/** Seconds the slide really runs when a paged list needs longer than its duration; else 0. */
const runsLonger = computed(() => {
    if (!slide.value) return 0;
    const seconds = slideSeconds(slide.value, stage.pages ?? {});
    return seconds > slide.value.durationSeconds ? seconds : 0;
});

function mediaUrl(id: string | undefined, fit: 'crop' | 'max' = 'crop'): string | null {
    const media = id ? editor.media.find((m) => m.id === id) : undefined;
    return media ? sizedImageUrl(media.imageUrl, 272, 153, fit) : null;
}

const slideFill = computed<Fill>(() =>
    slide.value && slide.value.background.kind !== 'media' ? slide.value.background : { kind: 'solid', color: '#000000' },
);

const backgroundKinds = [
    { value: 'solid', label: t.inspector.backgroundKind.solid },
    { value: 'linear-gradient', label: t.inspector.backgroundKind.gradient },
    { value: 'media', label: t.inspector.backgroundKind.image },
];

/**
 * "Bild" was chosen but no picture is in yet: the segment and the picture field show it, while the slide keeps its fill
 * until a picture is picked – cancelling the library loses nothing, and "Farbe" shows the old fill again.
 */
const wantsImage = ref(false);
watch(() => `${slide.value?.id}|${slide.value?.background.kind}`, () => {
    wantsImage.value = false;
});
const backgroundKind = computed(() => (wantsImage.value ? 'media' : (slide.value?.background.kind ?? 'solid')));

function setBackgroundKind(kind: string): void {
    if (!slide.value) return;
    if (kind === 'media') {
        wantsImage.value = true;
        if (slide.value.background.kind !== 'media') context.pickImage('background');
        return;
    }
    wantsImage.value = false;
    const next = fillOfKind(slideFill.value, kind as Fill['kind']);
    if (next !== slide.value.background) editor.updateSlide({ background: next });
}

/** The division of the slide (Plan.md 87 B): the tiles, the summary in words, and a change keeps every block where it is. */
const portrait = computed(() => editor.stage.height > editor.stage.width);
const splitOptions = computed(() => splitTiles(portrait.value));
const layout = computed(() => ({
    split: slide.value?.layout?.split ?? 'none',
    share: slide.value?.layout?.share,
    header: slide.value?.layout?.header ?? false,
    footer: slide.value?.layout?.footer ?? false,
    gap: slide.value?.layout?.gap ?? 'normal',
}));
/** The gap only matters where there are areas (Plan.md 92). */
const hasRegions = computed(() => layout.value.split !== 'none' || layout.value.header || layout.value.footer);
const gapOptions = computed(() => (['none', 'tight', 'normal', 'wide'] as const).map((value) => ({ value, label: t.inspector.layoutGaps[value] })));
function setLayout(patch: Partial<SlideLayout>): void {
    editor.setSlideLayout({ ...layout.value, ...patch });
}
const layoutSummary = computed(() => {
    const words = t.inspector.layoutSummary;
    const { split, header, footer, gap } = layout.value;
    const gapWords = hasRegions.value && gap !== 'normal' ? words.gap[gap] : '';
    if (split === 'none' && (header || footer)) return (header && footer ? words.onlyBoth : header ? words.onlyHeader : words.onlyFooter) + gapWords;
    const base =
        split === 'halves' ? (portrait.value ? words.halvesRows : words.halvesColumns) : split === 'wide-narrow' ? words.wideNarrow : split === 'narrow-wide' ? words.narrowWide : words.none;
    return base + (header && footer ? words.withBoth : header ? words.withHeader : footer ? words.withFooter : '') + gapWords;
});

/** A slide shared with other playlists is explained under "Allgemein" while it is shared. */
useGeneralHelp(() => (linkedNames.value ? [{ term: t.help.terms.linked, text: t.inspector.linkedInfo }] : []));
const layoutHelp = computed(() => ({ items: hasRegions.value ? [{ term: t.inspector.layoutGap, text: t.inspector.layoutGapInfo }] : [] }));
const progressStyleOptions = [
    { value: 'bar', label: t.inspector.progressStyles.bar },
    { value: 'segments', label: t.inspector.progressStyles.segments },
];
const advanceOptions = (['time', 'time-click', 'click'] as const).map((value) => ({ value, label: t.inspector.advances[value] }));
/** Only by click (Plan.md 124 B): no duration, no progress. */
const clickOnly = computed(() => editor.draft?.playlist.advance === 'click');
const progressPlacementOptions = [
    { value: 'inset', label: t.inspector.progressPlacements.inset },
    { value: 'edge', label: t.inspector.progressPlacements.edge },
];
/** The time the slide is meant for (Plan.md 149 D1), and what is wrong with it. */
const timeText = computed(() => (slide.value ? slideTimeText(slide.value, stage.now, stage.timeZone) : null));
const timeHint = computed(() => {
    const { showFrom, showUntil } = slide.value ?? {};
    if (showFrom && showUntil && showUntil <= showFrom) return t.inspector.slideEndFirst;
    return slide.value && slidePhase(slide.value, stage.now, stage.timeZone) === 'over' ? t.inspector.slideOverHint : '';
});
/** The folded "Folie" (Plan.md 132 B): how long it stands, and whether it is left out. */
const slideSummary = computed(() =>
    slide.value ? [`${slide.value.durationSeconds} ${t.inspector.unitSeconds}`, ...(slide.value.enabled ? [timeText.value].filter((x) => x !== null) : [t.inspector.hiddenShort])].join(' · ') : '',
);
const slideHelp = {
    items: [
        { term: t.inspector.displaySeconds, text: t.inspector.displaySecondsInfo },
        { term: t.inspector.enabled, text: t.inspector.enabledInfo },
        { term: `${t.inspector.showFrom} · ${t.inspector.showUntil}`, text: t.inspector.showTimeInfo },
    ],
};
/** The bar in the folded summary of "Präsentation" (Plan.md 132 A): only while it is on, with its form and placement. */
const progressSummary = computed(() => {
    const playlist = editor.draft?.playlist;
    if (!playlist?.progress || clickOnly.value) return [];
    return [
        t.inspector.progressShort,
        ...(playlist.progressStyle === 'segments' ? [t.inspector.progressStyles.segments] : []),
        ...(playlist.progressPlacement === 'edge' ? [t.inspector.progressEdgeShort] : []),
    ];
});
const playlistHelp = {
    items: [
        { term: t.inspector.schedule, text: t.inspector.scheduleInfo },
        { term: t.inspector.interaction, text: t.inspector.interactionInfo },
        th.advance,
        { term: t.inspector.progress, text: t.inspector.progressInfo },
        th.pageProgressStyle,
        th.pageProgressPlacement,
    ],
};

const playlistSummary = computed(() =>
    editor.screens.length ? editor.screens.map((s) => s.name).join(', ') : t.inspector.noScreen,
);
const advanceSummary = computed(() => {
    const advance = editor.draft?.playlist.advance;
    return advance && advance !== 'time' ? [t.inspector.advanceShort[advance]] : [];
});
const playlistSectionSummary = computed(() => [playlistSummary.value, ...advanceSummary.value, ...progressSummary.value].join(' · '));
const backgroundSummary = computed(() => {
    const background = slide.value?.background;
    if (!background) return '';
    return background.kind === 'solid' ? t.inspector.backgroundKind.solid : background.kind === 'linear-gradient' ? t.inspector.backgroundKind.gradient : t.inspector.backgroundKind.image;
});
/** The colours a fill shows, as swatches beside the folded summary. */
const backgroundColors = computed(() => {
    const background = slide.value?.background;
    if (!background || background.kind === 'media') return [];
    return background.kind === 'solid' ? [background.color] : background.stops.map((stop) => stop.color);
});
</script>

<template>
    <section v-if="slide" class="level level--slide" data-testid="slide-inspector">
        <!-- The slide's own settings under a divider of their own (Plan.md 133), in the group with the others: one open at a time. -->
        <InspectorDivider :label="t.inspector.levels.thisSlide" testid="level-this-slide" />
        <InspectorSection id="slide" :title="t.inspector.slideSection" :summary="slideSummary" :help="slideHelp">
            <TextField :model-value="slide.name" :label="t.common.name" :maxlength="100" testid="slide-name" @update:model-value="editor.updateSlide({ name: $event })" />
            <!-- A slide that other playlists show too (Plan.md 49): changes here count there as well. -->
            <div v-if="linkedNames" class="linked" data-testid="slide-linked">
                <span v-tip="t.inspector.linkedAlso(linkedNames)" class="linked-text" data-testid="slide-linked-in">
                    <Icon name="link" :size="14" />
                    <span class="linked-names">{{ t.inspector.linkedAlso(linkedNames) }}</span>
                    <span v-if="editor.linkPending(slide.id)" class="linked-pending" data-testid="slide-link-pending">
                        {{ t.inspector.linkedPending }}
                    </span>
                </span>
                <button class="d-btn" type="button" data-testid="slide-unlink" @click="editor.unlinkSlide(slide.id)">
                    {{ t.inspector.unlink }}
                </button>
            </div>
            <NumberField
                :model-value="slide.durationSeconds"
                :label="t.inspector.displaySeconds"
                :unit="t.inspector.unitSeconds"
                :min="1"
                :max="3600"
                testid="duration-input"
                @update:model-value="editor.updateSlide({ durationSeconds: $event })"
            />
            <ToggleField :model-value="slide.enabled" :label="t.inspector.enabled" testid="slide-enabled" @update:model-value="editor.updateSlide({ enabled: $event })" />
            <DateTimeField :model-value="slide.showFrom" :label="t.inspector.showFrom" testid="slide-from" @update:model-value="editor.updateSlide({ showFrom: $event })" />
            <DateTimeField :model-value="slide.showUntil" :label="t.inspector.showUntil" testid="slide-until" @update:model-value="editor.updateSlide({ showUntil: $event })" />
            <p v-if="timeHint" class="hint" data-testid="slide-time-hint">
                {{ timeHint }}
            </p>
            <p v-if="clickOnly" class="hint" data-testid="duration-click-hint">
                {{ t.inspector.advanceNoDuration }}
            </p>
            <p v-if="runsLonger" class="hint" data-testid="duration-hint">
                {{ t.inspector.runsLonger(runsLonger) }}
            </p>
        </InspectorSection>
        <InspectorSection id="layout" :title="t.inspector.layout" :summary="layoutSummary" :help="layoutHelp">
            <TileField
                :model-value="splitValue(layout)"
                :options="splitOptions"
                :label="t.inspector.layout"
                testid="layout-split"
                @update:model-value="setLayout(readSplit($event as string))"
            />
            <ToggleField :model-value="layout.header" :label="t.inspector.layoutHeader" testid="layout-header" @update:model-value="setLayout({ header: $event })" />
            <ToggleField :model-value="layout.footer" :label="t.inspector.layoutFooter" testid="layout-footer" @update:model-value="setLayout({ footer: $event })" />
            <SegmentField
                v-if="hasRegions"
                :model-value="layout.gap"
                :options="gapOptions"
                :label="t.inspector.layoutGap"
                testid="layout-gap"
                @update:model-value="setLayout({ gap: $event as SlideLayout['gap'] })"
            />
        </InspectorSection>
        <InspectorSection id="background" :title="t.inspector.background" :summary="backgroundSummary" :help="th.background">
            <template #summary-extra>
                <span v-for="(color, i) in backgroundColors" :key="i" class="swatch" :style="{ background: color }" />
            </template>
            <SegmentField
                :model-value="backgroundKind"
                :options="backgroundKinds"
                :label="t.common.fill.kind"
                testid="background-kind"
                @update:model-value="setBackgroundKind(String($event))"
            />
            <MediaField
                v-if="backgroundKind === 'media'"
                :filled="slide.background.kind === 'media'"
                :pick-label="t.inspector.pickImage"
                :swap-label="t.inspector.swapImage"
                :preview-url="slide.background.kind === 'media' ? mediaUrl(slide.background.mediaId) : null"
                testid="pick-background"
                @pick="context.pickImage('background')"
            />
            <FillEditor
                v-else
                no-kind
                :model-value="slideFill"
                @focus="edit.onFocus"
                @blur="edit.onBlur"
                @update:model-value="editor.updateSlide({ background: $event })"
            />
        </InspectorSection>
    </section>

    <!-- The playlist is the designers' own (schema 1.4); where it runs, the screens' schedules decide. -->
    <section v-if="editor.draft" class="level level--playlist" data-testid="playlist-level">
        <InspectorDivider :label="t.inspector.levels.wholePlaylist" testid="level-playlist" />
        <InspectorSection id="playlist" :title="t.inspector.playlist" :summary="playlistSectionSummary" :help="playlistHelp">
            <div data-testid="playlist-info" class="playlist-info">
                <TextField
                    :model-value="editor.draft.playlist.name"
                    :label="t.common.name"
                    :maxlength="100"
                    testid="playlist-name-input"
                    @update:model-value="editor.renamePlaylist($event)"
                />
                <dl>
                    <dt>{{ t.inspector.format }}</dt>
                    <dd>
                        {{ editor.stage.height > editor.stage.width ? t.inspector.portrait : t.inspector.landscape }},
                        {{ editor.stage.width }} × {{ editor.stage.height }} px
                    </dd>
                    <dt>{{ t.inspector.runsOn }}</dt>
                    <dd data-testid="playlist-screens">{{ playlistSummary }}</dd>
                </dl>
                <SelectField
                    :model-value="editor.draft.playlist.advance ?? 'time'"
                    :options="advanceOptions"
                    :label="t.inspector.advance"
                    testid="playlist-advance"
                    @update:model-value="editor.setAdvance($event as 'time' | 'time-click' | 'click')"
                />
                <!-- The bar belongs to the presentation, not to the slide (Plan.md 132 A): here, not among the slide's settings. -->
                <ToggleField
                    :model-value="!!editor.draft.playlist.progress"
                    :label="t.inspector.progress"
                    :disabled="clickOnly"
                    testid="playlist-progress"
                    @update:model-value="editor.setProgress($event)"
                />
                <SegmentField
                    v-if="editor.draft.playlist.progress"
                    :disabled="clickOnly"
                    :model-value="editor.draft.playlist.progressStyle ?? 'bar'"
                    :options="progressStyleOptions"
                    :label="t.inspector.progressStyle"
                    testid="playlist-progress-style"
                    @update:model-value="editor.setProgressStyle($event === 'segments' ? 'segments' : 'bar')"
                />
                <SegmentField
                    v-if="editor.draft.playlist.progress"
                    :disabled="clickOnly"
                    :model-value="editor.draft.playlist.progressPlacement ?? 'inset'"
                    :options="progressPlacementOptions"
                    :label="t.inspector.progressPlacement"
                    testid="playlist-progress-placement"
                    @update:model-value="editor.setProgressPlacement($event === 'edge' ? 'edge' : 'inset')"
                />
                <p v-if="clickOnly" class="hint" data-testid="advance-progress-hint">
                    {{ t.inspector.advanceNoProgress }}
                </p>
                <p class="hint" data-testid="schedule-hint">
                    {{ t.inspector.scheduleBefore }}
                    <RouterLink :to="{ name: 'schedules' }">{{ t.inspector.scheduleLink }}</RouterLink>
                </p>
                <p class="hint" data-testid="interaction-hint">
                    {{ t.inspector.interactionBefore }}
                    <RouterLink :to="{ name: 'designer' }">{{ t.inspector.interactionLink }}</RouterLink>
                    {{ t.inspector.interactionAfter }}
                </p>
                <p v-if="bannerRunning" class="hint" data-testid="banner-status">
                    {{ t.inspector.bannerRunningBefore(editor.draft.playlist.banner!.text) }}
                    <RouterLink :to="{ name: 'notices' }">{{ t.inspector.bannerLink }}</RouterLink>
                </p>
                <p v-else class="hint" data-testid="banner-status">
                    {{ t.inspector.bannerNoneBefore }} <RouterLink :to="{ name: 'notices' }">{{ t.inspector.bannerLink }}</RouterLink>
                </p>
            </div>
        </InspectorSection>
    </section>
</template>

<style scoped>
/* The name takes the room, the "?" stands at the end of its line. */
section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
}
/* Each level on a tinted surface of its own instead of lines (patch after `v0.73.0`): the slide lightly, the playlist a little more. */
.level {
    padding: 0 var(--d-space-3);
    border-radius: var(--d-radius-lg);
}
.level--slide {
    background: var(--d-level-slide);
}
.level--playlist {
    background: var(--d-level-playlist);
}
.level + .level {
    margin-top: var(--d-space-2);
}
.swatch {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1px solid var(--d-divider);
}
.linked {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    color: var(--d-text-muted);
    font-size: var(--d-size-sm);
}
.linked-text {
    display: flex;
    flex: 1 1 12rem;
    align-items: center;
    gap: 6px;
    min-width: 0;
}
.linked-text .d-icon {
    flex: none;
}
.linked-pending {
    flex: none;
    font-style: italic;
}
.linked-names {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.playlist-info {
    display: grid;
    gap: 10px;
}
.hint {
    margin: 0;
    color: var(--d-text-muted);
    font-size: var(--d-size-sm);
}
dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 12px;
    margin: 0;
    font-size: var(--d-size-sm);
}
dt {
    color: var(--d-text-muted);
}
dd {
    margin: 0;
}
</style>
