import { describe, expect, it } from 'vitest';
import { pdfFiles, readPdfSheet, type PdfPage, type PdfText } from './pdf-sheet';

/** 7 points a character: enough to place chords over syllables. */
const at = (x: number, y: number, text: string, height = 12): PdfText => ({ x, y, width: text.length * 7, height, text });
const page = (...items: PdfText[]): PdfPage => ({ width: 600, items });

const head = [at(40, 800, 'Erfundenes Lied', 18), at(40, 785, 'Key - A | Tempo - 120')];
const verse = (y: number, x = 40): PdfText[] => [
    at(x, y, 'VERSE 1'),
    at(x, y - 20, 'A'),
    at(x + 70, y - 20, 'D/A'),
    at(x, y - 32, 'Erfundene Zeile eins'),
    at(x, y - 58, 'noch eine Zeile dazu'),
    at(x, y - 84, 'und eine dritte Zeile'),
    at(x, y - 110, 'und auch eine vierte'),
];

describe('readPdfSheet (Plan.md 121 D)', () => {
    it('reads headings, key and the chords above their syllable, and leaves the head out', () => {
        const sheet = readPdfSheet([page(...head, ...verse(750), at(40, 100, 'CCLI Song # 1234567', 8), at(40, 90, '© Verlag', 8))])!;
        expect(sheet.key).toBe('A');
        expect(sheet.sections).toHaveLength(1);
        expect(sheet.sections[0]!.label).toBe('Strophe 1');
        expect(sheet.sections[0]!.lines[0]).toEqual({ text: 'Erfundene Zeile eins', chords: [{ at: 0, chord: 'A' }, { at: 10, chord: 'D/A' }] });
        expect(sheet.footer).toContain('Verlag');
        expect(sheet.footer).toContain('1234567');
    });

    it('puts a word together that was drawn apart for its chord, and a raised extension to its chord', () => {
        const items = [...verse(750), at(40, 610, 'Bm'), at(54, 615, '7', 9), at(120, 610, 'E'), at(40, 598, 'wenn sie sur -'), at(145, 598, 'rounded')];
        items.push(at(127, 615, '5', 9));
        const last = readPdfSheet([page(...head, ...items)])!.sections.flatMap((s) => s.lines).at(-1)!;
        expect(last.text).toBe('wenn sie surrounded');
        expect(last.chords.map((c) => c.chord)).toEqual(['Bm7', 'E5']);
    });

    it('keeps a line of chords without text, and splits chords written as one piece', () => {
        const sheet = readPdfSheet([page(...head, at(40, 770, 'INTRO'), at(40, 750, '| A   D | E |'), ...verse(720))])!;
        expect(sheet.sections[0]!.label).toBe('Intro');
        expect(sheet.sections[0]!.lines[0]!.chords.map((c) => c.chord)).toEqual(['|', 'A', 'D', '|', 'E', '|']);
    });

    it('goes on over a page and does not take its repeated title and number for text', () => {
        const more = page(at(40, 815, 'Seite 2'), at(40, 800, 'Erfundenes Lied', 18), at(40, 770, 'eine fünfte Zeile hier'), at(300, 20, 'Page 2 of 2'));
        const sheet = readPdfSheet([page(...head, ...verse(750), at(40, 30, '© Verlag', 8)), more])!;
        expect(sheet.sections.flatMap((s) => s.lines).map((l) => l.text)).toEqual([
            'Erfundene Zeile eins',
            'noch eine Zeile dazu',
            'und eine dritte Zeile',
            'und auch eine vierte',
            'eine fünfte Zeile hier',
        ]);
    });

    it('keeps a line on the next page that only repeats the first line of a song without a printed title', () => {
        const more = page(at(40, 800, 'noch etwas Neues hier'), at(40, 774, 'Erfundener Anfang'), at(40, 748, 'und noch ein Ende'));
        const sheet = readPdfSheet([page(at(40, 800, 'Erfundener Anfang'), at(40, 774, 'eine weitere Zeile'), ...verse(750)), more])!;
        expect(sheet.sections.flatMap((s) => s.lines).map((l) => l.text).slice(-3)).toEqual(['noch etwas Neues hier', 'Erfundener Anfang', 'und noch ein Ende']);
    });

    it('reads two columns one after the other', () => {
        const right = [at(320, 750, 'CHORUS'), at(320, 730, 'rechts steht der Refrain'), at(320, 704, 'rechts geht er weiter')];
        const sheet = readPdfSheet([page(...head, ...verse(750), ...right)])!;
        expect(sheet.sections.map((s) => [s.label, s.lines.length])).toEqual([
            ['Strophe 1', 4],
            ['Refrain', 2],
        ]);
    });

    it('keeps two columns apart where a long line of the left one reaches over the edge', () => {
        const long = at(40, 614, 'diese eine Zeile ist viel länger als alle anderen Zeilen');
        const right = [at(320, 750, 'CHORUS'), at(320, 730, 'rechts steht der Refrain'), at(320, 704, 'rechts geht er weiter')];
        const sheet = readPdfSheet([page(...head, ...verse(750), long, ...right)])!;
        expect(sheet.sections.at(-1)).toMatchObject({ label: 'Refrain', lines: [{ text: 'rechts steht der Refrain' }, { text: 'rechts geht er weiter' }] });
    });

    it('takes centred headings for one column', () => {
        const lines = [720, 694, 668, 642].map((y) => at(120, y, 'eine lange zentrierte Zeile quer über die Seite'));
        const sheet = readPdfSheet([page(at(250, 800, 'Titel', 18), at(270, 745, 'Verse 1'), ...lines, at(270, 610, 'Chorus'), at(120, 584, 'und noch eine zentrierte Zeile'))])!;
        expect(sheet.sections.map((s) => [s.label, s.lines.length])).toEqual([
            ['Strophe 1', 4],
            ['Refrain', 1],
        ]);
    });

    it('keeps a line that reads like the title, and a heading that comes again without a title above', () => {
        const titled = readPdfSheet([page(...head, ...verse(750), at(40, 614, 'Erfundenes Lied'))])!;
        expect(titled.sections.flatMap((s) => s.lines).at(-1)!.text).toBe('Erfundenes Lied');
        const chorus = (y: number) => [at(40, y, 'CHORUS'), at(40, y - 26, 'Refrain mit einer Zeile')];
        const sheet = readPdfSheet([page(...chorus(800), ...verse(740), ...chorus(590))])!;
        expect(sheet.sections.map((s) => s.label)).toEqual(['Refrain', 'Strophe 1', 'Refrain']);
    });

    it('finds the key below a CCLI number in the head', () => {
        const sheet = readPdfSheet([page(at(40, 800, 'Titel', 18), at(40, 790, 'CCLI Song # 1234567', 8), at(40, 778, 'Key: G'), ...verse(750))])!;
        expect(sheet.key).toBe('G');
        expect(sheet.footer).toBe('CCLI-Liednummer 1234567');
    });

    it('is not kept busy by a piece of endless spaces', () => {
        const start = performance.now();
        readPdfSheet([page(...head, ...verse(750), { ...at(40, 610, ''), text: `Seite 1${' '.repeat(40_000)}(` })]);
        expect(performance.now() - start).toBeLessThan(500);
    });

    it('reads lyrics without headings and chords, apart by their wider gaps', () => {
        const lines = [700, 686, 672, 640, 626, 612].map((y, i) => at(40, y, `Zeile ${'abcdef'[i]} ohne Akkorde hier`));
        expect(readPdfSheet([page(at(40, 760, 'Titel', 18), ...lines)])!.sections.map((s) => s.lines.length)).toEqual([3, 3]);
    });

    it('gives nothing for a scan, for sheet music with its torn words, and for the signs of a music font', () => {
        expect(readPdfSheet([page()])).toBeNull();
        const torn = Array.from({ length: 8 }, (_, i) => ['Hal -', 'le -', 'lu -', 'ja und', 'lo -', 'bet ihn'].map((t, n) => at(40 + n * 60, 700 - i * 40, t))).flat();
        expect(readPdfSheet([page(at(40, 750, 'Verse 1'), ...torn)])).toBeNull();
        const signs = Array.from({ length: 8 }, (_, i) => at(40, 700 - i * 40, 'wir singen ein Lied \uE050\uE0A4\uE0A4'));
        expect(readPdfSheet([page(at(40, 750, 'Verse 1'), ...signs)])).toBeNull();
    });

    it('does not take words for chords', () => {
        const sheet = readPdfSheet([page(...head, ...verse(750), at(40, 610, 'Amen'), at(40, 584, 'Da bist Du'))])!;
        expect(sheet.sections.flatMap((s) => s.lines).slice(-2)).toEqual([
            { text: 'Amen', chords: [] },
            { text: 'Da bist Du', chords: [] },
        ]);
    });
});

it('opens chord sheets first and sheet music last', () => {
    const files = [{ name: 'Lied-leadsheet.pdf' }, { name: 'Lied.PDF' }, { name: 'Lied.txt' }, { name: 'Lied-chordchart.pdf' }];
    expect(pdfFiles(files).map((f) => f.name)).toEqual(['Lied-chordchart.pdf', 'Lied.PDF', 'Lied-leadsheet.pdf']);
});
