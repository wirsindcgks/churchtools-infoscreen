/**
 * The text of a song from a PDF (Plan.md 121 D): the last resort where an arrangement has neither ChordPro nor `.sng` nor `.txt`. A PDF
 * knows no lines, only pieces of text with a place; from these the lines, the headings and the chords above their syllable are built and
 * written as ChordPro, which `readChordPro` reads like any other. Sheet music and scans give no usable text: then `null`, never letters
 * in disorder. Pure – the PDF itself is opened in `src/pdf/reader.ts`.
 */
import { isHeading, readChordPro, type SongSheet } from './songsheet';

/** A piece of text on a page, in points; `y` grows upwards, as PDF counts. */
export interface PdfText {
    x: number;
    y: number;
    width: number;
    height: number;
    text: string;
}

export interface PdfPage {
    width: number;
    items: PdfText[];
}

interface Row {
    y: number;
    items: PdfText[];
}

const CHORD =
    /^\(?(?:N\.?C\.?|[A-H](?:is|es|s|#|b|♯|♭)?(?:maj|min|dim|aug|sus|add|omit|no|m|M|j|\d|[#b♯♭+°øΔ()-])*(?:\/[A-H](?:is|es|s|#|b|♯|♭)?)?)\)?$/;
/** What stands between the chords of an instrumental line. */
const BAR = /^(?:\|{1,2}:?|:\|{1,2}|\/+|%|-|\(?\d?x\d?\)?)$/i;
/** Headings of chord sheets that the other files do not have; shown as they are written. */
const MORE_HEADINGS = /^(?:turnaround|vamp|break|coda|breakdown|solo)\s*\d*[a-z]?\s*:?$/i;
const FOOTER = /^(?:ccli\b|©|\(c\)|copyright\b)/i;
const NOISE = /^(?:page\s+\d+(?:\s*(?:of|\/)\s*\d+)?|seite\s+\d+(?:\s*(?:von|\/)\s*\d+)?|\d+(?:\s*\/\s*\d+)?|for use solely.*|note:? reproduction.*)$/i;

const rowText = (row: Row): string => row.items.map((item) => item.text).join(' ');
const right = (item: PdfText): number => item.x + item.width;
/** "VERSE 2 (x2)" is a heading too. */
const heading = (text: string): boolean => text.length <= 60 && [text, text.replace(/\s*\(.*\)\s*$/, '')].some((t) => isHeading(t) || MORE_HEADINGS.test(t.trim()));
/** Page numbers and the like. Long pieces are none: the file is a foreign one, and the pattern must not be kept busy by it. */
const isNoise = (text: string): boolean => text.length <= 200 && NOISE.test(text);
const isChord = (text: string): boolean => CHORD.test(text);
const isChordRow = (row: Row): boolean => row.items.every((item) => isChord(item.text) || BAR.test(item.text)) && row.items.some((item) => isChord(item.text));

/** Some programs write a whole line of chords as one piece, apart by spaces: each chord gets its own place. */
function pieces(item: PdfText): PdfText[] {
    const text = item.text.trim();
    const tokens = text.split(/\s+/);
    const own = { ...item, text };
    if (tokens.length < 2 || !tokens.every((t) => isChord(t) || BAR.test(t))) return [own];
    const perChar = item.width / item.text.length;
    return [...item.text.matchAll(/\S+/g)].map((m) => ({ ...item, text: m[0], x: item.x + m.index * perChar, width: m[0].length * perChar }));
}

function toRows(items: PdfText[]): Row[] {
    const rows: Row[] = [];
    for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
        const row = rows.at(-1);
        if (row && row.y - item.y <= 2) row.items.push(item);
        else rows.push({ y: item.y, items: [item] });
    }
    rows.forEach((row) => row.items.sort((a, b) => a.x - b.x));
    // A raised "7" stands as a line of its own just above its "Bm": it joins the chord it touches.
    for (let i = rows.length - 1; i > 0; i--) {
        const [above, row] = [rows[i - 1]!, rows[i]!];
        if (above.y - row.y > 8 || !isChordRow(row)) continue;
        const owners = above.items.map((raised) => row.items.find((item) => Math.abs(right(item) - raised.x) < 3 && isChord(item.text + raised.text)));
        if (!owners.every((owner) => owner !== undefined)) continue;
        above.items.forEach((raised, n) => {
            owners[n]!.text += raised.text;
            owners[n]!.width += raised.width;
        });
        rows.splice(i - 1, 1);
    }
    return rows;
}

/** No line of a song is that long as one piece. */
const MAX_PIECE = 400;

/**
 * Two columns are told by headings at the left and in the right half; what stands above both is the head. A long line of the left column
 * may reach over the edge, it still belongs where it begins. Headings in the right half alone are centred ones, unless nothing crosses.
 */
function columnsOf(page: PdfPage): PdfText[][] {
    const items = page.items.filter((item) => item.text.length <= MAX_PIECE && item.text.trim()).flatMap(pieces);
    const inRightHalf = items.filter((item) => item.x > page.width * 0.4 && heading(item.text));
    if (!inRightHalf.length) return [items];
    const edge = Math.min(...inRightHalf.map((item) => item.x)) - 4;
    const top = Math.max(...items.filter((item) => heading(item.text)).map((item) => item.y)) + 4;
    const body = items.filter((item) => item.y <= top && !FOOTER.test(item.text) && !isNoise(item.text));
    const atLeft = body.some((item) => item.x < page.width * 0.3 && heading(item.text));
    if (!atLeft && body.some((item) => item.x < edge && right(item) > edge + 4)) return [items];
    const inRight = (item: PdfText): boolean => body.includes(item) && item.x >= edge;
    return [items.filter((item) => !inRight(item)), items.filter(inRight)];
}

/** Brackets and braces mean something in ChordPro. */
const plain = (text: string): string => text.replace(/[[{]/g, '(').replace(/[\]}]/g, ')');

/** The line with its chords in brackets, before the character they stand above; `joins` counts the words put together from syllables. */
function chordLine(texts: PdfText[], chords: PdfText[]): { line: string; joins: number } {
    let line = '';
    let joins = 0;
    let end = 0;
    const places: number[] = [];
    for (const item of texts) {
        if (line && /\p{L}\s-$/u.test(line)) {
            // "sur -" and "rounded" are one word, drawn apart to make room for the chord.
            line = line.slice(0, -2);
            places.length = line.length;
            joins++;
        } else if (line && !/\s$/.test(line)) {
            line += ' ';
            places.push(end);
        }
        const text = plain(item.text);
        for (let i = 0; i < text.length; i++) places.push(item.x + (item.width * i) / text.length);
        line += text;
        end = right(item);
    }
    joins += line.match(/\p{L}\s-\s(?=\p{L})/gu)?.length ?? 0;
    line = line.replace(/\s-$/, '-');
    let out = line;
    for (const chord of [...chords].reverse()) {
        const found = places.findIndex((x) => x >= chord.x - 2);
        const at = found < 0 ? line.length : Math.min(found, line.length);
        out = `${out.slice(0, at)}[${chord.text}]${out.slice(at)}`;
    }
    return { line: out, joins };
}

function median(values: number[]): number {
    return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

/** The song of a PDF, or `null` where it holds no text that reads as one. */
export function readPdfSheet(pages: PdfPage[]): SongSheet | null {
    const columns = pages.flatMap(columnsOf).map(toRows);
    const rows = columns.flat();
    const hasHeadings = rows.some((row) => heading(rowText(row)));
    const hasChords = rows.some(isChordRow);
    const gaps = columns.flatMap((column) => column.slice(1).map((row, i) => column[i]!.y - row.y));
    const wide = median(gaps) * 1.6;

    const out: string[] = [];
    const footer: string[] = [];
    let key: string | undefined;
    let song: string | undefined;
    let license: string | undefined;
    let started = false;
    let words = 0;
    let joins = 0;
    let textLines = 0;
    // Only what stands above the song is a title; many a song begins with its title as the first line, too.
    const first = rows[0] ? rowText(rows[0]) : '';
    const title = heading(first) ? null : first;
    const heightOf = (row: Row | undefined): number => Math.max(0, ...(row?.items.map((item) => item.height) ?? []));
    const titleHeight = heightOf(rows[0]);
    // Without a printed title the first row is a line of the song: larger than what follows is only a real one.
    const titleRows = titleHeight > heightOf(rows[1]) + 1 ? 3 : 1;

    for (const column of columns) {
        let inFooter = false;
        for (let i = 0; i < column.length; i++) {
            const row = column[i]!;
            const text = rowText(row);
            const gap = i > 0 ? column[i - 1]!.y - row.y : 0;
            if (FOOTER.test(text) || (inFooter && started && !heading(text) && !isChordRow(row))) {
                inFooter = true;
                const number = /(\d{3,})/.exec(text)?.[1];
                if (/^ccli\b.*(?:license|licence|lizenz)/i.test(text)) license ??= number;
                else if (/^ccli\b/i.test(text)) song ??= number;
                else if (!isNoise(text)) footer.push(text);
                continue;
            }
            inFooter = false;
            // The title comes again at the top of every further page, maybe below its number, in the size of a title.
            const again = started && i < titleRows && column !== columns[0] && text === title && Math.abs(heightOf(row) - titleHeight) < 1;
            if (isNoise(text) || again) continue;
            if (heading(text)) {
                started = true;
                out.push('', `{comment: ${plain(text)}}`);
                continue;
            }
            if (!started) {
                key ??= /\b(?:key|tonart)\b\s*[-–:]?\s*([A-H](?:#|b)?m?)(?![\p{L}])/iu.exec(text)?.[1];
                // Without headings the song begins at its first chords, or below the first wide gap.
                if (hasHeadings || !(hasChords ? isChordRow(row) : gap > wide)) continue;
                started = true;
            } else if (!hasHeadings && gap > wide) {
                out.push('');
            }
            const next = column[i + 1];
            const chords = isChordRow(row) ? row.items : [];
            if (chords.length) {
                const below = next && !isChordRow(next) && !heading(rowText(next)) && !FOOTER.test(rowText(next));
                if (!below || row.y - next.y > 1.4 * Math.max(...next.items.map((item) => item.height))) {
                    out.push(chords.map((item) => `[${item.text}]`).join(' '));
                    continue;
                }
                i++;
            }
            const line = chordLine(chords.length ? next!.items : row.items, chords);
            out.push(line.line);
            textLines++;
            joins += line.joins;
            words += line.line.replace(/\[[^\]]*\]/g, '').match(/\p{L}+/gu)?.length ?? 0;
        }
    }

    // Notes instead of a text: words torn into syllables, or signs of a music font. Few words are no song either.
    const letters = out.join('').replace(/\s/g, '');
    const strange = letters.match(/[\p{Co}\p{Cc}\p{Cn}\uFFFD]/gu)?.length ?? 0;
    if (textLines < 4 || words < textLines * 2 || joins > words * 0.12 || strange > letters.length * 0.03) return null;
    if (!hasHeadings && !hasChords && words < textLines * 3) return null;

    const head = [
        ...(key ? [`{key: ${key}}`] : []),
        ...(footer.length ? [`{copyright: ${plain(footer.join(' '))}}`] : []),
        ...(song ? [`{ccli: ${song}}`] : []),
        ...(license ? [`{ccli_license: ${license}}`] : []),
    ];
    const sheet = readChordPro([...head, ...out].join('\n'));
    return sheet.sections.length ? sheet : null;
}

const CHORDS_FIRST = /chord|akkord|griff/i;
const NOTES_LAST = /lead|noten|sheet|piano|klavier|vocal|satz|score|hymn|partitur/i;

/** The PDFs of an arrangement, the most promising first: chord sheets before others before sheet music, told by their name. */
export function pdfFiles<T extends { name?: string | null }>(files: readonly T[]): T[] {
    const rank = (file: T): number => (CHORDS_FIRST.test(file.name ?? '') ? 0 : NOTES_LAST.test(file.name ?? '') ? 2 : 1);
    return files.filter((file) => /\.pdf$/i.test((file.name ?? '').trim())).sort((a, b) => rank(a) - rank(b));
}
