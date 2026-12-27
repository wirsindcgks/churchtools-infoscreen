import type { ComponentPublicInstance } from 'vue';
import type { Block } from '../model/schema';

/** A block that failed while it was drawn (Plan.md 149): the name of its slide and its type – no message, which could carry data. */
export interface BlockFault {
    slide: string;
    block: string;
}

/** At most this many go into the sign of life. */
const REPORTED = 20;
/** A slide on show sets up its failing blocks again this often: what healed is gone, what is still broken is noted anew. */
export const FAULT_RETRY_MS = 60_000;
/** A fault nobody noted again for this long no longer counts: its slide is gone, or its presentation no longer runs. */
export const FAULT_AGE_MS = 30 * 60_000;

/**
 * Which blocks of this screen fail. Vue leaves out the part that threw and draws the rest; without this nobody would hear of it.
 * A slide forgets its faults when it comes on show and before every retry: what is still broken fails again at once.
 * `now` is a clock that never jumps, since the one of the device may be set while the player runs.
 */
export function createFaultLog(now: () => number = () => performance.now()) {
    const faults = new Map<string, Map<string, BlockFault & { at: number }>>();
    /** Written to the console already: a block that fails every second must not fill it on a kiosk that runs for weeks. */
    const logged = new Set<string>();
    return {
        begin(slideId: string): void {
            faults.delete(slideId);
        },
        add(slide: { id: string; name: string }, block: Pick<Block, 'id' | 'type'>, error: unknown): void {
            const key = `${slide.id}/${block.id}`;
            if (!logged.has(key)) console.error(`Baustein „${block.type}“ auf der Folie „${slide.name}“:`, error);
            logged.add(key);
            const known = faults.get(slide.id) ?? new Map<string, BlockFault & { at: number }>();
            known.set(block.id, { slide: slide.name, block: block.type, at: now() });
            faults.set(slide.id, known);
        },
        list(): BlockFault[] {
            const oldest = now() - FAULT_AGE_MS;
            return [...faults.values()]
                .flatMap((f) => [...f.values()])
                .filter((f) => f.at >= oldest)
                .slice(0, REPORTED)
                .map(({ slide, block }) => ({ slide, block }));
        },
    };
}

export type FaultLog = ReturnType<typeof createFaultLog>;

/** The block a failing component belongs to: its own or that of the nearest parent that draws one. */
export function blockOf(instance: ComponentPublicInstance | null): Block | null {
    for (let at = instance; at; at = at.$parent) {
        const block = (at.$props as { block?: Block }).block;
        if (block?.id && block.type) return block;
    }
    return null;
}
