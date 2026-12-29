<script setup lang="ts">
/**
 * The "Schrift" section every block with a text style includes (Plan.md 79, B2): font, size, weight, capitals, colour,
 * alignment and – where the block has a choice – the vertical position. `alignQuick` marks the alignment for the
 * short menu (the text block); the colour always goes there.
 */
import { computed } from 'vue';
import { t } from '../../i18n/designer';
import { th } from '../../i18n/help';
import { fontDef } from '../../player/fonts';
import { verticalAlignOf } from '../../player/format';
import ColorField from '../ColorField.vue';
import InspectorSection from '../InspectorSection.vue';
import { useEdit } from './edit';
import NumberField from './fields/NumberField.vue';
import SegmentField from './fields/SegmentField.vue';
import FontField from './fields/FontField.vue';
import ToggleField from './fields/ToggleField.vue';
import { useBlockEdit, type StyledBlock } from './use-block';

/**
 * `effects`: `'shadow'` adds the shadow of the text (every block with a font since Plan.md 83), `'all'` the shadow and the
 * band behind the lines (the text block, where both go to the short menu); without it neither shows (Plan.md F3).
 * `details`: the block has smaller text beside its title, whose size can be set apart (Plan.md 151 B).
 * `place`: the place of an appointment stands free there and may have a size of its own (Plan.md 152).
 * The song sheet chooses here whether its font size is automatic or fixed (Plan.md 153).
 */
const props = defineProps<{ block: StyledBlock; alignQuick?: boolean; effects?: 'shadow' | 'all'; details?: boolean; place?: boolean }>();
const edit = useEdit();
const { editor, setBlock, setStyle } = useBlockEdit(() => props.block);

const style = computed(() => props.block.style);
const weights = [
    { value: 400, label: t.inspector.weights.normal },
    { value: 600, label: t.inspector.weights.semibold },
    { value: 700, label: t.inspector.weights.bold },
];
const aligns = [
    { value: 'left', label: t.inspector.aligns.left, icon: 'align-left' },
    { value: 'center', label: t.inspector.aligns.center, icon: 'align-center' },
    { value: 'right', label: t.inspector.aligns.right, icon: 'align-right' },
] as const;
const verticals = [
    { value: 'top', label: t.inspector.verticals.top, icon: 'valign-top' },
    { value: 'middle', label: t.inspector.verticals.middle, icon: 'valign-middle' },
    { value: 'bottom', label: t.inspector.verticals.bottom, icon: 'valign-bottom' },
] as const;

/** `null` for every block whose font size simply counts. */
const sizing = computed(() => (props.block.type === 'songsheet' ? (props.block.sizing ?? 'auto') : null));
const sizings = [
    { value: 'auto', label: t.inspector.sizingAuto },
    { value: 'fixed', label: t.inspector.sizingFixed },
];
const detailSizes = [
    { value: 'small', label: t.inspector.detailsSmall },
    { value: 'normal', label: t.inspector.detailsNormal },
    { value: 'large', label: t.inspector.detailsLarge },
];
/** The step the details have as well means "like them" again. Not so for large, which is a little more for the place. */
function setPlace(size: 'small' | 'normal' | 'large'): void {
    setStyle({ place: size !== 'large' && size === (style.value.details ?? 'normal') ? undefined : size });
}
const lineHeights = [
    { value: 'tight', label: t.inspector.spacingTight },
    { value: 'normal', label: t.inspector.spacingNormal },
    { value: 'loose', label: t.inspector.spacingWide },
];
const spacings = [
    { value: 'tight', label: t.inspector.spacingTight },
    { value: 'normal', label: t.inspector.spacingNormal },
    { value: 'wide', label: t.inspector.spacingWide },
];
const shadows = [
    { value: 'none', label: t.inspector.shadowNone },
    { value: 'soft', label: t.inspector.shadowSoft },
    { value: 'strong', label: t.inspector.shadowStrong },
];
const hasShadow = computed(() => !!style.value.shadow && style.value.shadow !== 'none');

/** The help of the section (Plan.md 98, D): only the fields this block shows. */
const help = computed(() => {
    const f = th.font;
    const effects = props.effects === 'all' ? [f.shadow, f.highlight, ...(style.value.highlight ? [f.highlightColor, f.highlightOpacity] : [])] : props.effects ? [f.shadow] : [];
    const items = [
        ...(props.block.type === 'text' ? [f.level] : []),
        f.family,
        ...(sizing.value ? [th.songsheet.sizing] : []),
        f.size,
        ...(props.details ? [f.details] : []),
        ...(props.place ? [f.place] : []),
        f.weight,
        f.uppercase,
        f.color,
        f.align,
        f.lineHeight,
        f.letterSpacing,
        ...effects,
        ...(verticalAlignOf(props.block) ? [f.vertical] : []),
    ];
    return { intro: f.intro, items };
});
/** Folded sections say what is set inside (Plan.md 47). */
const summary = computed(() => {
    const base = t.inspector.fontSummary(fontDef(style.value.fontFamily).label, style.value.fontSize, !!style.value.uppercase);
    const effects = [sizing.value && t.inspector.sizingSummary[sizing.value], props.details && style.value.details && t.inspector.detailsSummary[style.value.details], props.place && style.value.place && t.inspector.placeSummary[style.value.place], hasShadow.value && t.inspector.shadowSummary, props.effects === 'all' && style.value.highlight && t.inspector.highlight];
    return [base, ...effects].filter(Boolean).join(' · ');
});
</script>

<template>
    <InspectorSection id="font" :title="t.inspector.font" :summary="summary" :help="help">
        <template #summary-extra>
            <span class="swatch" :style="{ background: style.color }" />
        </template>
        <slot name="first" />
        <FontField :model-value="style.fontFamily" :label="t.inspector.fontFamily" testid="font-family" @update:model-value="setStyle({ fontFamily: $event })" />
        <SegmentField
            v-if="sizing"
            :model-value="sizing"
            :options="sizings"
            :label="t.inspector.sizing"
            testid="songsheet-sizing"
            @update:model-value="setBlock({ sizing: $event === 'fixed' ? 'fixed' : undefined })"
        />
        <NumberField :model-value="style.fontSize" :label="t.inspector.fontSize" unit="px" :min="8" testid="font-size" @update:model-value="setStyle({ fontSize: $event })" />
        <SegmentField
            v-if="details"
            :model-value="style.details ?? 'normal'"
            :options="detailSizes"
            :label="t.inspector.textDetails"
            testid="text-details"
            @update:model-value="setStyle({ details: $event === 'normal' ? undefined : ($event as 'small') })"
        />
        <SegmentField
            v-if="place"
            :model-value="style.place ?? style.details ?? 'normal'"
            :options="detailSizes"
            :label="t.inspector.textPlace"
            testid="text-place"
            @update:model-value="setPlace($event as 'small')"
        />
        <SegmentField
            :model-value="style.fontWeight"
            :options="weights"
            :label="t.inspector.fontWeight"
            testid="font-weight"
            stacked
            @update:model-value="setStyle({ fontWeight: $event as 400 })"
        />
        <ToggleField :model-value="style.uppercase ?? false" :label="t.inspector.uppercase" testid="text-uppercase" @update:model-value="setStyle({ uppercase: $event })" />
        <ColorField
            :label="t.common.fill.solid"
            quick
            testid="text-color"
            :model-value="style.color"
            @focus="edit.onFocus"
            @blur="edit.onBlur"
            @update:model-value="setStyle({ color: $event })"
        />
        <SegmentField
            :model-value="style.align"
            :options="aligns"
            :label="t.inspector.align"
            testid="text-align"
            :quick="alignQuick"
            @update:model-value="setStyle({ align: $event as 'left' })"
        />
        <SegmentField
            :model-value="style.lineHeight ?? 'normal'"
            :options="lineHeights"
            :label="t.inspector.lineHeight"
            testid="text-line-height"
            @update:model-value="setStyle({ lineHeight: $event === 'normal' ? undefined : ($event as 'tight') })"
        />
        <SegmentField
            :model-value="style.letterSpacing ?? 'normal'"
            :options="spacings"
            :label="t.inspector.letterSpacing"
            testid="text-letter-spacing"
            @update:model-value="setStyle({ letterSpacing: $event === 'normal' ? undefined : ($event as 'tight') })"
        />
        <SegmentField
            v-if="effects"
            :quick="effects === 'all'"
            :model-value="style.shadow ?? 'none'"
            :options="shadows"
            :face="(value) => t.inspector.shadowFace[(value as 'none') ?? 'none']"
            :label="t.inspector.shadow"
            testid="text-shadow"
            @update:model-value="setStyle({ shadow: $event === 'none' ? undefined : ($event as 'soft') })"
        />
        <template v-if="effects === 'all'">
            <ToggleField
                quick
                :model-value="!!style.highlight"
                :label="t.inspector.highlight"
                testid="text-highlight"
                @update:model-value="setStyle({ highlight: $event ? { color: editor.theme.accent, opacity: 80 } : undefined })"
            />
            <template v-if="style.highlight">
                <ColorField
                    :label="t.inspector.highlightColor"
                    testid="text-highlight-color"
                    :model-value="style.highlight.color"
                    @focus="edit.onFocus"
                    @blur="edit.onBlur"
                    @update:model-value="setStyle({ highlight: { ...style.highlight!, color: $event } })"
                />
                <NumberField
                    :model-value="style.highlight.opacity"
                    :label="t.inspector.highlightOpacity"
                    unit="%"
                    :min="0"
                    :max="100"
                    testid="text-highlight-opacity"
                    @update:model-value="setStyle({ highlight: { ...style.highlight!, opacity: $event } })"
                />
            </template>
        </template>
        <SegmentField
            v-if="verticalAlignOf(block)"
            :model-value="verticalAlignOf(block)!"
            :options="verticals"
            :label="t.inspector.vertical"
            testid="text-vertical-align"
            @update:model-value="setStyle({ verticalAlign: $event as 'top' })"
        />
    </InspectorSection>
</template>

<style scoped>
.swatch {
    width: 10px;
    height: 10px;
    border: 1px solid var(--d-divider);
    border-radius: 50%;
}
</style>
