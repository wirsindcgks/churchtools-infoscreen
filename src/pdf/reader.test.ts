// @vitest-environment node
import { expect, it } from 'vitest';
import { readPdf } from './reader';

/** A PDF of one page, written by hand; the library repairs the missing table of its parts. */
function pdf(content: string): ArrayBuffer {
    const parts = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ];
    const text = `%PDF-1.4\n${parts.map((part, i) => `${i + 1} 0 obj\n${part}\nendobj\n`).join('')}trailer\n<< /Root 1 0 R /Size 6 >>\n%%EOF`;
    return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

it('hands out the pieces of text with their places', async () => {
    const pages = await readPdf(pdf('BT /F1 12 Tf 40 700 Td (Erfundene Zeile) Tj ET'));
    expect(pages).toHaveLength(1);
    expect(pages[0]!.width).toBe(595);
    expect(pages[0]!.items).toEqual([expect.objectContaining({ x: 40, y: 700, text: 'Erfundene Zeile' })]);
});

it('names a file that is no PDF as such', async () => {
    await expect(readPdf(new TextEncoder().encode('kein PDF').buffer as ArrayBuffer)).rejects.toMatchObject({ name: 'InvalidPDFException' });
});
