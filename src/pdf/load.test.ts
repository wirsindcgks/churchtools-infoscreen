import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const scripts = () => [...document.head.querySelectorAll<HTMLScriptElement>('script[src*="pdf-reader.js"]')];
const reader = vi.fn(async () => []);

beforeEach(() => vi.resetModules());
afterEach(() => {
    scripts().forEach((script) => script.remove());
    delete window.infoscreenReadPdf;
});

it('loads the reader once, also for two songs at the same time', async () => {
    const { pdfReader } = await import('./load');
    const both = Promise.all([pdfReader(), pdfReader()]);
    expect(scripts()).toHaveLength(1);
    expect(scripts()[0]!.src).toContain('pdf-reader.js?v=');
    window.infoscreenReadPdf = reader;
    scripts()[0]!.dispatchEvent(new Event('load'));
    expect(await both).toEqual([reader, reader]);
    await pdfReader();
    expect(scripts()).toHaveLength(1);
});

it('asks again after a failure, under another address: a browser may remember the failed one', async () => {
    const { pdfReader } = await import('./load');
    const first = pdfReader();
    const address = scripts()[0]!.src;
    scripts()[0]!.dispatchEvent(new Event('error'));
    await expect(first).rejects.toThrow('nicht laden');
    void pdfReader().catch(() => undefined);
    expect(scripts()).toHaveLength(1);
    expect(scripts()[0]!.src).not.toBe(address);
});

it('does not add the script again and again where the browser is too old to run it', async () => {
    const { pdfReader } = await import('./load');
    const first = pdfReader();
    scripts()[0]!.dispatchEvent(new Event('load'));
    await expect(first).rejects.toThrow('läuft in diesem Browser nicht');
    await expect(pdfReader()).rejects.toThrow('läuft in diesem Browser nicht');
    expect(scripts()).toHaveLength(1);
});
