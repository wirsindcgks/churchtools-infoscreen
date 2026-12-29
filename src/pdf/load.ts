/** Fetches the PDF reader when the first song needs it (Plan.md 121 D) – see `reader.ts` for why it is a file of its own. */
import type { PdfPage } from '../agenda/pdf-sheet';

let loading: Promise<void> | null = null;

function loadReader(): Promise<void> {
    // In development there is no bundle; the build drops this line.
    if (import.meta.env.DEV) return import('./reader').then(() => undefined);
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = 'module';
        // The version keeps the browser from answering with the file of an older package.
        script.src = `${import.meta.env.BASE_URL}pdf-reader.js?v=${encodeURIComponent(__APP_VERSION__)}`;
        script.onload = () => resolve();
        script.onerror = () => {
            script.remove();
            reject(new Error('Der PDF-Leser ließ sich nicht laden.'));
        };
        document.head.append(script);
    });
}

export async function readPdfPages(data: ArrayBuffer): Promise<PdfPage[]> {
    if (!window.infoscreenReadPdf) {
        loading ??= loadReader().finally(() => (loading = null));
        await loading;
    }
    if (!window.infoscreenReadPdf) throw new Error('Der PDF-Leser ließ sich nicht starten.');
    return window.infoscreenReadPdf(data);
}
