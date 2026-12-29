/** Fetches the PDF reader when the first song needs it (Plan.md 121 D) – see `reader.ts` for why it is a file of its own. */
import type { readPdf } from './reader';

type Reader = typeof readPdf;

let loading: Promise<void> | null = null;
let failures = 0;
/** The file came but did not start: a browser too old for it. It will not do better the next time. */
let unusable = false;

function loadScript(): Promise<void> {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = 'module';
        // The version keeps the browser from answering with the file of an older package; the count, from repeating a failure it remembers.
        script.src = `${import.meta.env.BASE_URL}pdf-reader.js?v=${encodeURIComponent(__APP_VERSION__)}${failures ? `&try=${failures}` : ''}`;
        script.onload = () => {
            unusable = !window.infoscreenReadPdf;
            resolve();
        };
        script.onerror = () => {
            script.remove();
            failures++;
            reject(new Error('Der PDF-Leser ließ sich nicht laden.'));
        };
        document.head.append(script);
    });
}

/** In development there is no bundle; the build drops the first way. */
const load = (): Promise<void> => (import.meta.env.DEV && import.meta.env.MODE !== 'test' ? import('./reader').then(() => undefined) : loadScript());

export async function pdfReader(): Promise<Reader> {
    if (!window.infoscreenReadPdf && !unusable) {
        loading ??= load().finally(() => (loading = null));
        await loading;
    }
    if (!window.infoscreenReadPdf) throw new Error('Der PDF-Leser läuft in diesem Browser nicht.');
    return window.infoscreenReadPdf;
}
