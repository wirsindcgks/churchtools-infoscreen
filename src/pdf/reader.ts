/**
 * Opens a PDF and hands out its pieces of text (Plan.md 121 D). Its own entry of the build: `pdf-reader.js` in the root of the package,
 * with a fixed name like `sw.js` – the library is larger than the player itself and loaded only for a song that has nothing but a PDF. A
 * running kiosk tab finds the file under the same address after an update; the only thing both sides share is `window.infoscreenReadPdf`.
 *
 * The part of the library that otherwise runs in a worker is bundled along: it sets `globalThis.pdfjsWorker`, and no further file is asked for.
 */
import 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PdfPage } from '../agenda/pdf-sheet';

/** A song has two or three pages; a whole song book by mistake must not keep a TV busy. */
const MAX_PAGES = 8;
/** A broken file must not go on being read behind the back of a player that has given up on it. */
const GIVE_UP_MS = 15_000;

export async function readPdf(data: ArrayBuffer): Promise<PdfPage[]> {
    const task = getDocument({ data: new Uint8Array(data), verbosity: 0, disableFontFace: true, useSystemFonts: false });
    let late = false;
    const timer = setTimeout(() => {
        late = true;
        void task.destroy();
    }, GIVE_UP_MS);
    try {
        const pdf = await task.promise;
        const pages: PdfPage[] = [];
        for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
            const page = await pdf.getPage(n);
            const { items } = await page.getTextContent();
            const [left = 0, , right = 0] = page.view;
            pages.push({
                width: right - left,
                items: items.flatMap((item) =>
                    'str' in item && item.str.trim() && !item.transform[1]
                        ? [{ x: item.transform[4] - left, y: item.transform[5], width: item.width, height: item.height, text: item.str }]
                        : [],
                ),
            });
        }
        return pages;
    } catch (error) {
        // Stopped by the timer: the player tells "too slow" from "broken" by the name.
        if (late) throw Object.assign(new Error('Das PDF brauchte zu lange.'), { name: 'TimeoutError' });
        throw error;
    } finally {
        clearTimeout(timer);
        await task.destroy();
    }
}

declare global {
    interface Window {
        infoscreenReadPdf?: typeof readPdf;
    }
}

if (typeof window !== 'undefined') window.infoscreenReadPdf = readPdf;
