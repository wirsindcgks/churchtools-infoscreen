import { t } from '../i18n/designer';
import type { SlideDoc } from '../model/schema';
import { slidePhase } from '../player/slide-time';

/** "24.12." or "24.12.2027, 18:00" from a wall time; the year only when it is not this one, midnight without a time. */
export function wallDate(wall: string, now: Date): string {
    const [, year, month, day, time] = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(wall) ?? [];
    if (!year) return wall;
    return `${day}.${month}.${year === String(now.getFullYear()) ? '' : year}${time === '00:00' ? '' : `, ${time}`}`;
}

/** What the folded "Folie" says about the time of a slide; null without one. */
export function slideTimeText(slide: Pick<SlideDoc, 'showFrom' | 'showUntil'>, now: Date, timeZone: string): string | null {
    const phase = slidePhase(slide, now, timeZone);
    if (phase === 'over') return t.inspector.slideOver;
    if (phase === 'later') return t.inspector.slideFrom(wallDate(slide.showFrom!, now));
    return slide.showUntil ? t.inspector.slideUntil(wallDate(slide.showUntil, now)) : null;
}

/** The same behind the seconds in the slide list, where the name needs the room: only why the slide does not show now, the day alone. */
export function slideTimeNote(slide: Pick<SlideDoc, 'showFrom' | 'showUntil'>, now: Date, timeZone: string): string | null {
    const phase = slidePhase(slide, now, timeZone);
    if (phase === 'over') return t.inspector.slideOver;
    return phase === 'later' ? t.inspector.slideFrom(wallDate(slide.showFrom!.slice(0, 11) + '00:00', now)) : null;
}
