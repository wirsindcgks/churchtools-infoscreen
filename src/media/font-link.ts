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
    files: Partial<Record<Cut, File>> & { 400: File };
    /** The service splits its fonts by alphabet and only the Latin part came: letters like „ł“ are missing. */
    latinOnly: boolean;
}

interface Face {
    family: string;
    url: string;
    latin: boolean;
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

function descriptor(body: string, name: string): string | undefined {
    return new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]+)`, 'i').exec(body)?.[1]?.trim();
}

/** The first font file of a `src` we can take; a `data:` address or another format does not count. */
function fileAddress(src: string | undefined, base: URL): string | null {
    for (const match of (src ?? '').matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi)) {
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
        const url = fileAddress(descriptor(body!, 'src'), base);
        if (!url) continue;
        const range = descriptor(body!, 'unicode-range');
        const latin = !range || /U\+0{0,4}-0*FF\b/i.test(range);
        if (!latin) {
            latinOnly = true;
            continue;
        }
        const [from, to] = (descriptor(body!, 'font-weight') ?? '400').replace('normal', '400').replace('bold', '700').split(/\s+/).map(Number);
        const family = (descriptor(body!, 'font-family') ?? '').replace(/^['"]|['"]$/g, '');
        for (const cut of CUTS) {
            if (cut >= from! && cut <= (to ?? from!)) faces[cut] ??= { family, url, latin };
        }
    }
    return { faces, latinOnly };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

async function read(fetcher: Fetch, url: string): Promise<Response> {
    let response: Response;
    try {
        // Nothing of the church goes along: no cookies, and no address of its ChurchTools.
        response = await fetcher(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
        // The browser does not say why: no network, or a site that forbids being read from another page.
        throw new Error(t.design.font.custom.link.blocked);
    }
    if (!response.ok) throw new Error(t.design.font.custom.link.notFound);
    return response;
}

async function fetchFile(fetcher: Fetch, address: string): Promise<File> {
    const response = await read(fetcher, address);
    const url = new URL(address);
    const name = decodeURIComponent(url.pathname.split('/').at(-1)!);
    if (Number(response.headers.get('content-length') ?? 0) > FONT_MAX_BYTES) throw new Error(t.media.library.tooLarge(name, FONT_MAX_BYTES / 1024 / 1024));
    return new File([await response.arrayBuffer()], name);
}

/** Fetches the font behind a link; rejects with a sentence for the page. The upload checks each file once more, like one picked by hand. */
export async function fetchLinkedFont(link: string, fetcher: Fetch = (url, init) => fetch(url, init)): Promise<LinkedFont> {
    const text = t.design.font.custom.link;
    const address = fontAddress(link);
    if (endingOf(address)) {
        const file = await fetchFile(fetcher, address.href);
        return { name: file.name, files: { 400: file }, latinOnly: false };
    }
    const css = await (await read(fetcher, address.href)).text();
    const { faces, latinOnly } = facesOf(css.length > CSS_MAX_CHARS ? '' : css, address);
    const normal = faces[400];
    if (!normal) throw new Error(Object.keys(faces).length ? text.noNormal : text.noFont);
    const files: Partial<Record<Cut, File>> = {};
    // One file for several weights (a variable font) goes up once, as the normal cut.
    const seen = new Set<string>();
    for (const cut of CUTS) {
        const face = faces[cut];
        if (!face || face.family !== normal.family || seen.has(face.url)) continue;
        seen.add(face.url);
        files[cut] = await fetchFile(fetcher, face.url);
    }
    return { name: normal.family, files: files as LinkedFont['files'], latinOnly };
}
