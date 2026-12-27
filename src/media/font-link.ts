/**
 * A font from a link (Plan.md 151 A, Befunde.md G88): the designer fetches it once, and it goes to the church's own ChurchTools like
 * an uploaded file – the screens never ask a foreign server. The link is a font file, a stylesheet with `@font-face`, or a
 * page of cdnfonts.com, whose stylesheet has a known address (the page itself cannot be read from here).
 * Only after a click, only https.
 */
import { t } from '../i18n/designer';
import { FONT_EXTENSIONS, FONT_MAX_BYTES } from './font';

export type Cut = 400 | 600 | 700;
const CUTS: readonly Cut[] = [400, 600, 700];
const TIMEOUT_MS = 20_000;
/** A stylesheet is text of a few kilobytes; whatever is larger is none. */
const CSS_MAX_CHARS = 1024 * 1024;

export interface LinkedFont {
    name: string;
    /** A variable font is the same `File` in several cuts. */
    files: Partial<Record<Cut, File>> & { 400: File };
    /** The service splits its fonts by alphabet and only the Latin part came: letters like „ł“ are missing. */
    latinOnly: boolean;
}

interface Face {
    family: string;
    url: string;
}

/** The address to fetch for what was typed: the stylesheet of a cdnfonts page, else the link itself. Throws when it is no https link. */
export function fontAddress(link: string): URL {
    let url: URL;
    try {
        url = new URL(link.trim());
    } catch {
        throw new Error(t.design.font.custom.link.invalid);
    }
    if (url.protocol !== 'https:') throw new Error(t.design.font.custom.link.invalid);
    const page = /^(?:www\.)?cdnfonts\.com$/.test(url.hostname) && /^\/([\w-]+)\.font$/.exec(url.pathname);
    return page ? new URL(`https://fonts.cdnfonts.com/css/${page[1]}`) : url;
}

function descriptors(body: string, name: string): string[] {
    return [...body.matchAll(new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]+)`, 'gi'))].map((match) => match[1]!.trim());
}

/** What counts in CSS when a face names a descriptor twice: the last one. */
function descriptor(body: string, name: string): string | undefined {
    return descriptors(body, name).at(-1);
}

/** Whether a `unicode-range` holds a letter; without one a face holds them all. */
function covers(range: string | undefined, letter: string): boolean {
    if (!range) return true;
    const code = letter.codePointAt(0)!;
    return [...range.matchAll(/U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/gi)].some(([, from, to]) => {
        const start = parseInt(from!.replace(/\?/g, '0'), 16);
        const end = parseInt(to ?? from!.replace(/\?/g, 'f'), 16);
        return code >= start && code <= end;
    });
}

/** The first font file of a `src` we can take; a `data:` address or another format does not count. */
function fileAddress(src: string, base: URL): string | null {
    for (const match of src.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi)) {
        try {
            const url = new URL(match[1] ?? match[2] ?? match[3] ?? '', base);
            if (url.protocol === 'https:' && endingOf(url)) return url.href;
        } catch {
            // Not an address: the next one may be.
        }
    }
    return null;
}

function endingOf(url: URL): string | undefined {
    const path = url.pathname.toLowerCase();
    return FONT_EXTENSIONS.find((ext) => path.endsWith(ext));
}

/**
 * The upright cuts 400, 600 and 700 a stylesheet names. Where the same cut comes in parts, one per alphabet, the part with
 * the basic Latin letters – umlauts included – is taken: a font holds one file per cut.
 */
export function facesOf(css: string, base: URL): { faces: Partial<Record<Cut, Face>>; latinOnly: boolean } {
    const faces: Partial<Record<Cut, Face>> = {};
    let latinOnly = false;
    for (const [, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@font-face\s*{([^}]*)}/gi)) {
        if (!/^normal$/i.test(descriptor(body!, 'font-style') ?? 'normal')) continue;
        // Old stylesheets name `src` twice, one of them only for .eot; the last one with a file we can take counts.
        const url = descriptors(body!, 'src').map((src) => fileAddress(src, base)).filter((address) => address !== null).at(-1);
        if (!url) continue;
        const range = descriptor(body!, 'unicode-range');
        if (!covers(range, 'A') || !covers(range, 'ä')) {
            latinOnly = true;
            continue;
        }
        const [from, to] = (descriptor(body!, 'font-weight') ?? '400').replace('normal', '400').replace('bold', '700').split(/\s+/).map(Number);
        const family = (descriptor(body!, 'font-family') ?? '').replace(/^['"]|['"]$/g, '');
        for (const cut of CUTS) {
            if (cut >= from! && cut <= (to ?? from!)) faces[cut] ??= { family, url };
        }
    }
    return { faces, latinOnly };
}

/** A sentence for the page, unlike what the browser throws. */
class LinkError extends Error {}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

async function read<T>(fetcher: Fetch, url: string, take: (response: Response) => Promise<T>): Promise<T> {
    try {
        // Nothing of the church goes along: no cookies, and no address of its ChurchTools.
        const response = await fetcher(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!response.ok) throw new LinkError(t.design.font.custom.link.notFound);
        // Within the same `try`: a download may also break off halfway.
        return await take(response);
    } catch (e) {
        if (e instanceof LinkError) throw e;
        // The browser does not say why: no network, or a site that forbids being read from another page.
        throw new LinkError(t.design.font.custom.link.blocked);
    }
}

function fileName(address: string): string {
    const name = new URL(address).pathname.split('/').at(-1)!;
    try {
        return decodeURIComponent(name);
    } catch {
        return name; // "%E4" from an old server is no UTF-8
    }
}

function fetchFile(fetcher: Fetch, address: string): Promise<File> {
    const name = fileName(address);
    return read(fetcher, address, async (response) => {
        if (Number(response.headers.get('content-length') ?? 0) > FONT_MAX_BYTES) throw new LinkError(t.media.library.tooLarge(name, FONT_MAX_BYTES / 1024 / 1024));
        return new File([await response.arrayBuffer()], name);
    });
}

/** Fetches the font behind a link; rejects with a sentence for the page. The upload checks each file once more, like one picked by hand. */
export async function fetchLinkedFont(link: string, fetcher: Fetch = (url, init) => fetch(url, init)): Promise<LinkedFont> {
    const text = t.design.font.custom.link;
    const address = fontAddress(link);
    if (endingOf(address)) {
        const file = await fetchFile(fetcher, address.href);
        return { name: file.name, files: { 400: file }, latinOnly: false };
    }
    const css = await read(fetcher, address.href, (response) => response.text());
    const { faces, latinOnly } = facesOf(css.length > CSS_MAX_CHARS ? '' : css, address);
    const normal = faces[400];
    if (!normal) throw new Error(Object.keys(faces).length ? text.noNormal : text.noFont);
    const files: Partial<Record<Cut, File>> = {};
    // One file for several weights is a variable font: it stands for each of them, fetched once.
    const fetched = new Map<string, File>();
    for (const cut of CUTS) {
        const face = faces[cut];
        if (!face || face.family !== normal.family) continue;
        const file = fetched.get(face.url) ?? (await fetchFile(fetcher, face.url));
        fetched.set(face.url, file);
        files[cut] = file;
    }
    return { name: normal.family, files: files as LinkedFont['files'], latinOnly };
}
