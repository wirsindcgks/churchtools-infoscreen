/** The time a slide is meant for (schema 1.74, Plan.md 149 D1): "Zeigen ab" and "Zeigen bis", the church's wall time like the band's `until`. */
import type { SlideDoc } from '../model/schema';
import { wallTime } from './banner';

type Timed = Pick<SlideDoc, 'enabled' | 'showFrom' | 'showUntil'>;

/** Where a slide stands in its time: still to come, now, or over. An end that is not after the start is over at once. */
export function slidePhase(slide: Pick<SlideDoc, 'showFrom' | 'showUntil'>, now: Date, timeZone: string): 'later' | 'now' | 'over' {
    if (!slide.showFrom && !slide.showUntil) return 'now';
    const wall = wallTime(now, timeZone);
    if (slide.showUntil && wall >= slide.showUntil.slice(0, 16)) return 'over';
    return slide.showFrom && wall < slide.showFrom.slice(0, 16) ? 'later' : 'now';
}

/** Whether a screen shows the slide now: switched on and within its time. */
export function slideShown(slide: Timed, now: Date, timeZone: string): boolean {
    return slide.enabled && slidePhase(slide, now, timeZone) === 'now';
}
