import type { ComponentPublicInstance } from 'vue';
import type { Block } from '../model/schema';

/** A block that failed while it was drawn (Plan.md 149): the name of its slide and its type – no message, which could carry data. */
export interface BlockFault {
    slide: string;
    block: string;
}

/** At most this many go into the sign of life. */
const REPORTED = 5;

/**
 * Which blocks of this screen fail. Vue leaves out the part that threw and draws the rest; without this nobody would hear of it.
 * A slide forgets its faults when it comes on show again: what is still broken fails again at once, what healed is gone.
 */
export function createFaultLog() {
    const faults = new Map<string, Map<string, BlockFault>>();
    return {
        begin(slideId: string): void {
            faults.delete(slideId);
        },
        add(slide: { id: string; name: string }, block: Pick<Block, 'id' | 'type'>, error: unknown): void {
            const known = faults.get(slide.id) ?? new Map<string, BlockFault>();
            // Once per showing: a block that fails every second must not fill the console of a kiosk that runs for weeks.
            if (!known.has(block.id)) console.error(`Baustein „${block.type}“ auf der Folie „${slide.name}“:`, error);
            known.set(block.id, { slide: slide.name, block: block.type });
            faults.set(slide.id, known);
        },
        clear(): void {
            faults.clear();
        },
        list(): BlockFault[] {
            return [...faults.values()].flatMap((f) => [...f.values()]).slice(0, REPORTED);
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
