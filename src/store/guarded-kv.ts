/**
 * Keeps an older build from writing over what a newer one has stored. A designer's tab may stay open across an update of
 * the extension; what it does not know – a block, a field – it drops while reading, and saving would delete it for good.
 * Every save reads the category before it writes, so the values seen last tell what a write would replace.
 *
 * Only the documents people edit count. What screens and phones write (signs of life, positions, choices) is renewed
 * all the time, and a TV must not fall silent because another screen already runs the next version.
 */
import { SCHEMA_VERSION } from '../model/schema';
import { NewerDataError } from '../model/read';
import type { KvBackend } from './kv';

const EDITED_KINDS = new Set(['screen', 'playlist', 'schedule', 'slide', 'media', 'settings', 'theme', 'template', 'playlist-draft', 'slide-draft', 'playlist-previous', 'slide-previous']);

/** Whether a document was written with a newer schema than this build knows (same major; a newer major is not read at all). */
export function isNewer(doc: { schema?: { major?: unknown; minor?: unknown } } | null | undefined): boolean {
    const { major, minor } = doc?.schema ?? {};
    return major === SCHEMA_VERSION.major && typeof minor === 'number' && minor > SCHEMA_VERSION.minor;
}

function holdsNewer(text: string): boolean {
    try {
        const doc = JSON.parse(text) as { kind?: string; schema?: object; slide?: { schema?: object } } | null;
        // A slide draft carries the slide with a version of its own.
        return !!doc && EDITED_KINDS.has(doc.kind ?? '') && (isNewer(doc) || isNewer(doc.slide));
    } catch {
        return false;
    }
}

export class GuardedKv implements KvBackend {
    /** The values seen last that a newer build wrote, as `category/value`. */
    private readonly newer = new Set<string>();

    constructor(private readonly kv: KvBackend) {}

    /** Throws before the first write of a save that would replace one of these values. */
    assertWritable(categoryId: number, valueIds: Iterable<number | undefined>): void {
        for (const id of valueIds) if (this.newer.has(`${categoryId}/${id}`)) throw new NewerDataError();
    }

    listCategories: KvBackend['listCategories'] = () => this.kv.listCategories();
    createCategory: KvBackend['createCategory'] = (category) => this.kv.createCategory(category);
    createValue: KvBackend['createValue'] = (categoryId, value) => this.kv.createValue(categoryId, value);
    deleteValue: KvBackend['deleteValue'] = (categoryId, valueId) => this.kv.deleteValue(categoryId, valueId);

    async listValues(categoryId: number) {
        const values = await this.kv.listValues(categoryId);
        for (const { id, value } of values) {
            if (holdsNewer(value)) this.newer.add(`${categoryId}/${id}`);
            else this.newer.delete(`${categoryId}/${id}`);
        }
        return values;
    }

    async updateValue(categoryId: number, valueId: number, value: string): Promise<void> {
        this.assertWritable(categoryId, [valueId]);
        await this.kv.updateValue(categoryId, valueId, value);
    }
}
