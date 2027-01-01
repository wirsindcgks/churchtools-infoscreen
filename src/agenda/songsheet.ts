/**
 * The text of a song for the block "Liedblatt" (Plan.md 121 B, G82): three readers – ChordPro with chords, and the lyrics only
 * from `.sng` and `.txt` – that make one `SongSheet` of it, the transposing of the chords, and what the block shows at a given
 * moment of the agenda. Pure functions – what is fetched lives in `src/player/data.ts`.
 */
import { shownSlideIds } from '../model/embeds';
import type { Block, PlaylistEmbed } from '../model/schema';
import type { ControlDoc, RehearsalDoc } from './control';
import { POLL_AFTER_MS, POLL_BEFORE_MS, type AgendaPick, type LiveItem } from './live';

/** A chord (or a bar line "|", "‖:", ":‖") that stands above the character `at` of the text of its line. */
export interface SheetChord {
    at: number;
    chord: string;
}

export interface SheetLine {
    chords: SheetChord[];
    text: string;
}

export interface SheetSection {
    /** "Strophe 1", "Refrain"; empty where the file names none. */
    label: string;
    lines: SheetLine[];
    /** Not in the flow of the song (Plan.md 121 H): appended behind it, reached by choice only, never by "Weiter". */
    extra?: boolean;
    /** Which piece of a split part this is, from 1; missing = the part is whole (also a sheet stored before Plan.md 159). */
    piece?: { n: number; of: number };
}

/** A place in a song (Plan.md 159): the index into `sheet.sections` and the first line in it, missing = 0. */
export interface SheetPlace {
    section: number;
    line?: number;
}

/** A step of a song with a chosen number of lines; `from` is its first line in `sheet.sections`. */
export interface SheetPiece extends SheetSection {
    from: { section: number; line: number };
}

export interface SongSheet {
    /** The key the chords are written in, as the file names it (ChordPro `{key}`). */
    key?: string;
    sections: SheetSection[];
    /** Copyright and CCLI numbers, one line. */
    footer?: string;
}

export type SheetKind = 'chordpro' | 'sng' | 'txt';

/** Preferred first: ChordPro has the chords. */
const KINDS: [SheetKind, string[]][] = [
    ['chordpro', ['chordpro', 'cho', 'chopro', 'crd']],
    ['sng', ['sng']],
    ['txt', ['txt']],
];

/** The kind of a file by its name's ending, case-insensitive; `null` for anything else (`.pro` is also ProPresenter – not read). */
export function sheetKind(filename: string): SheetKind | null {
    const ending = /\.([^./\\]+)$/.exec(filename.trim())?.[1]?.toLowerCase();
    return KINDS.find(([, endings]) => ending !== undefined && endings.includes(ending))?.[0] ?? null;
}

/** The file to read among those of an arrangement: ChordPro before `.sng` before `.txt`. */
export function pickSheetFile<T extends { name?: string | null }>(files: readonly T[]): { file: T; kind: SheetKind } | null {
    for (const [kind] of KINDS) {
        const file = files.find((f) => sheetKind(f.name ?? '') === kind);
        if (file) return { file, kind };
    }
    return null;
}

/** What the files of an arrangement give the block: chords, only the lyrics, only a PDF (whose text is read where it can be, `pdf-sheet.ts`), or nothing (Plan.md 121). */
export type SongFileStatus = 'chords' | 'lyrics' | 'pdf' | 'none';

export function songFileStatus(files: readonly { name?: string | null }[]): SongFileStatus {
    const pick = pickSheetFile(files);
    if (pick) return pick.kind === 'chordpro' ? 'chords' : 'lyrics';
    return files.some((f) => /\.pdf$/i.test((f.name ?? '').trim())) ? 'pdf' : 'none';
}

/** The text of a file without byte order mark and with `\n` as the only line break. */
function lines(text: string): string[] {
    return text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
}

// --- headings ---

const HEADINGS: [RegExp, (number: string) => string][] = [
    [/^vers|^strophe/i, (n) => `Strophe${n}`],
    [/^pre-?\s?chorus/i, (n) => `Pre-Chorus${n}`],
    [/^chorus|^refrain/i, (n) => `Refrain${n}`],
    [/^bridge/i, (n) => `Bridge${n}`],
    [/^intro|^vorspiel/i, (n) => `Intro${n}`],
    [/^interlude|^zwischenspiel/i, (n) => `Zwischenspiel${n}`],
    [/^(ending|outro|schluss|nachspiel)/i, (n) => `Schluss${n}`],
    [/^tag/i, (n) => `Tag${n}`],
    [/^instrumental/i, (n) => `Instrumental${n}`],
];
const HEADING = /^(verse?|strophe|pre-?\s?chorus|chorus|refrain|bridge|intro|vorspiel|interlude|zwischenspiel|ending|outro|schluss|nachspiel|tag|instrumental|misc)\s*(?:(\d+[a-z]?)\s*)?:?$/i;

/** Whether the line is the heading of a section: as SongSelect writes it ("Verse 1", "Chorus 2", "Misc 1") or in German ("Vers 1:", "Schluss"). */
export function isHeading(line: string): boolean {
    return HEADING.test(line.trim());
}

/** "Verse 1" → "Strophe 1", "Chorus" → "Refrain"; what is not known stays as written. */
export function translateHeading(raw: string): string {
    const heading = raw.trim();
    const match = HEADING.exec(heading);
    if (!match) return heading;
    const number = match[2] ? ` ${match[2]}` : '';
    const found = HEADINGS.find(([pattern]) => pattern.test(match[1]!));
    return found ? found[1](number) : heading;
}

// --- ChordPro ---

/** Text and chords of one line: `[C]Hal[G]le` → text "Halle", chords C at 0 and G at 3. Bar lines in brackets are kept as they are. */
function chordLine(raw: string): SheetLine {
    const chords: SheetChord[] = [];
    let text = '';
    const pattern = /\[([^\]]*)\]/g;
    let last = 0;
    for (let match = pattern.exec(raw); match; match = pattern.exec(raw)) {
        text += raw.slice(last, match.index);
        last = match.index + match[0].length;
        const chord = match[1]!.trim();
        if (chord) chords.push({ at: text.length, chord: bar(chord) });
    }
    text += raw.slice(last);
    return { chords, text };
}

/** The bar lines SongSelect writes in brackets, as they are drawn: `|`, `||:` → `‖:`, `:||` → `:‖`; a chord stays. */
function bar(chord: string): string {
    if (chord === '||:') return '‖:';
    if (chord === ':||') return ':‖';
    return chord;
}

const DIRECTIVE = /^\{\s*([A-Za-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/;
const KIND_LABELS: Record<string, string> = { verse: 'Strophe', chorus: 'Refrain', bridge: 'Bridge', v: 'Strophe', c: 'Refrain', b: 'Bridge' };
const SHORT_START: Record<string, string> = { soc: 'chorus', sov: 'verse', sob: 'bridge', sot: 'tab', sog: 'grid' };

/** Copyright and the CCLI numbers as the one line under the song. */
function footerLine(copyright: string | undefined, song: string | undefined, license: string | undefined): string | undefined {
    const text = (copyright ?? '').trim();
    const parts = [
        text && !/^(©|\(c\))/i.test(text) ? `© ${text}` : text,
        song?.trim() ? `CCLI-Liednummer ${song.trim()}` : '',
        license?.trim() ? `CCLI-Lizenznummer ${license.trim()}` : '',
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : undefined;
}

/** The most lines a step of the stage monitor holds; a longer part is split (admin colleague: 32–44 pt; user 2026-11-11: four lines). */
export const MAX_SECTION_LINES = 4;

/** Pieces of equal size with at most `most` entries each: 10 by 4 are 4 + 3 + 3, the first pieces take the rest. */
function chunks<T>(items: readonly T[], most: number): T[][] {
    const count = Math.ceil(items.length / most);
    if (count < 2) return [[...items]];
    const size = Math.floor(items.length / count);
    const rest = items.length % count;
    const start = (i: number) => i * size + Math.min(i, rest);
    return Array.from({ length: count }, (_, i) => items.slice(start(i), start(i + 1)));
}

/**
 * A part longer than {@link MAX_SECTION_LINES} becomes pieces of equal size, "Refrain (1/2)", "Refrain (2/2)" – while reading the
 * file, so that the phone and every screen count the same steps; the screen does not know its size on the phone (Plan.md 121 G).
 */
function split(section: SheetSection): SheetSection[] {
    const pieces = chunks(section.lines, MAX_SECTION_LINES);
    if (pieces.length < 2) return [section];
    return pieces.map((lines, i) => ({
        label: section.label ? `${section.label} (${i + 1}/${pieces.length})` : '',
        lines,
        piece: { n: i + 1, of: pieces.length },
    }));
}

/** The heading of piece `n` (from 0) of `of`, made from that of a piece of the file: "Bridge (1/2) 2×". */
function pieceLabel(section: SheetSection, n: number, of: number): string {
    const [, head = '', times = ''] = /^(.*?)( \d+×)?$/.exec(section.label) ?? [];
    const name = section.piece ? head.replace(` (${section.piece.n}/${section.piece.of})`, '') : head;
    return `${name}${name && of > 1 ? ` (${n + 1}/${of})` : ''}${times}`;
}

/**
 * The steps of a song with at most `lines` lines each (Plan.md 159). With {@link MAX_SECTION_LINES} they are the parts of the sheet;
 * else the pieces a long part was split into are put together again and divided anew.
 */
export function piecesOf(sheet: SongSheet | null, lines = MAX_SECTION_LINES): SheetPiece[] {
    const sections = sheet?.sections ?? [];
    if (lines === MAX_SECTION_LINES) return sections.map((section, index) => ({ ...section, from: { section: index, line: 0 } }));
    const pieces: SheetPiece[] = [];
    for (let i = 0; i < sections.length; ) {
        const first = sections[i]!;
        const of = first.piece?.n === 1 ? first.piece.of : 1;
        let count = 1;
        while (count < of && sections[i + count]?.piece?.n === count + 1) count++;
        const rows = sections.slice(i, i + count).flatMap((section, k) => section.lines.map((line, at) => ({ line, from: { section: i + k, line: at } })));
        const parts = chunks(rows, lines);
        parts.forEach((part, n) =>
            pieces.push({
                label: pieceLabel(first, n, parts.length),
                lines: part.map((row) => row.line),
                ...(first.extra ? { extra: true } : {}),
                ...(parts.length > 1 ? { piece: { n: n + 1, of: parts.length } } : {}),
                from: part[0]?.from ?? { section: i, line: 0 },
            }),
        );
        i += count;
    }
    return pieces;
}

/** A button of the phone page: its name and the pieces it stands for, `first` to `last` in the list. */
export interface PartTile {
    label: string;
    extra?: boolean;
    first: number;
    last: number;
}

/**
 * The buttons for the steps of a song. `grouped` – one per part, however many steps it takes (Plan.md 159): with two lines a song had
 * twice as many buttons, and the refrain was hard to find. A part without a name keeps one per step, as they are told apart by number.
 */
export function partTiles(parts: readonly SheetSection[], grouped: boolean): PartTile[] {
    const tiles: PartTile[] = [];
    parts.forEach((part, i) => {
        const last = tiles.at(-1);
        if (grouped && part.label && part.piece && part.piece.n > 1 && last) last.last = i;
        else {
            const label = grouped && part.piece ? part.label.replace(` (${part.piece.n}/${part.piece.of})`, '') : part.label;
            tiles.push({ label, first: i, last: i, ...(part.extra ? { extra: true } : {}) });
        }
    });
    return tiles;
}

/** The parts to read along (Plan.md 159): those of the sheet, as headings every few lines would only disturb – larger ones where the screen shows more. */
export function readingParts(sheet: SongSheet | null, lines: number): SheetPiece[] {
    return piecesOf(sheet, Math.max(MAX_SECTION_LINES, lines));
}

/** The piece a place lies in: the last one that begins at or before it; 0 where there is none. */
export function pieceIndex(pieces: readonly SheetPiece[], place: SheetPlace): number {
    const line = place.line ?? 0;
    let index = 0;
    pieces.forEach(({ from }, i) => {
        if (from.section < place.section || (from.section === place.section && from.line <= line)) index = i;
    });
    return index;
}

/**
 * How many lines a screen shows at once (Plan.md 159): never fewer than the phone steps over at once, so that no text gets lost.
 * `own` – the setting of the block; `choice` – that of the musicians, without `lines` from a phone that steps by four; a screen that is
 * not `steerable` (not released, the phone does not learn its number) shows four at least.
 */
export function shownLines(own: number | undefined, choice: { lines?: number } | null, steerable: boolean): number {
    return Math.max(own ?? MAX_SECTION_LINES, choice ? (choice.lines ?? MAX_SECTION_LINES) : 0, steerable ? 0 : MAX_SECTION_LINES);
}

/**
 * The steps a screen shows of a song (Plan.md 159): those of `lines`, unless the phone's steps of `stepped` lines do not fit into them – ten
 * lines are 5+5 here and 4+3+3 there, and the second step would miss two lines. Then the whole song follows the phone: nothing sung gets
 * lost, and the size of the text stays the same through the song. `stepped` `null` – nobody steps.
 */
export function shownPieces(sheet: SongSheet | null, lines: number, stepped: number | null): SheetPiece[] {
    const own = piecesOf(sheet, lines);
    if (stepped === null || stepped === lines) return own;
    const steps = piecesOf(sheet, stepped);
    const begins = new Set(steps.map(({ from }) => `${from.section}:${from.line}`));
    return own.every(({ from }) => begins.has(`${from.section}:${from.line}`)) ? own : steps;
}

/**
 * "Misc 1" with "(Bridge)" as its first line is a bridge: the heading is taken from the brackets and the line is dropped.
 * Sections without a line are left out, long ones are split.
 */
function finish(sections: SheetSection[]): SheetSection[] {
    return sections
        .map((section) => {
            const first = section.lines[0];
            const hint = /^misc/i.test(section.label) && first && !first.chords.length ? /^\((.+)\)$/.exec(first.text.trim())?.[1] : undefined;
            return hint ? { label: translateHeading(hint), lines: section.lines.slice(1) } : section;
        })
        .filter((section) => section.lines.length > 0)
        .flatMap(split);
}

/**
 * ChordPro as SongSelect writes it: sections stand as `{comment: Verse 1}` (also `{start_of_verse: …}`, `{soc}`), a blank line
 * ends one; `{key}` is read, `{copyright}`, `{ccli}`, `{ccli_license}` make the footer; every other directive is left out.
 */
export function readChordPro(text: string): SongSheet {
    const sections: SheetSection[] = [];
    let current = null as SheetSection | null;
    let key: string | undefined;
    const meta: Record<string, string> = {};
    const open = (label: string): void => {
        current = { label, lines: [] };
        sections.push(current);
    };
    for (const raw of lines(text)) {
        const line = raw.trimEnd();
        if (/^\s*#/.test(line)) continue;
        if (!line.trim()) {
            current = null;
            continue;
        }
        const directive = DIRECTIVE.exec(line.trim());
        if (directive) {
            const name = directive[1]!.toLowerCase();
            const value = (directive[2] ?? '').trim();
            if (name === 'key') key = value || undefined;
            else if (name === 'copyright' || name === 'ccli' || name === 'ccli_license') meta[name] = value;
            else if (name === 'comment' || name === 'c') open(translateHeading(value));
            else if (name.startsWith('start_of_') || name in SHORT_START) {
                const kind = name in SHORT_START ? SHORT_START[name]! : name.slice('start_of_'.length);
                open(value ? translateHeading(value) : (KIND_LABELS[kind] ?? ''));
            } else if (name.startsWith('end_of_') || ['eoc', 'eov', 'eob', 'eot', 'eog'].includes(name)) current = null;
            continue;
        }
        // A directive written in a way not known is still none of the text.
        if (/^\{.*\}$/.test(line.trim())) continue;
        // "[Chorus]" alone on its line is a heading, not a chord.
        const heading = /^\[([^\]]+)\]$/.exec(line.trim())?.[1];
        if (heading && isHeading(heading)) {
            open(translateHeading(heading));
            continue;
        }
        if (!current) open('');
        current!.lines.push(chordLine(line));
    }
    return { ...(key ? { key } : {}), sections: finish(sections), ...footerOf(footerLine(meta.copyright, meta.ccli, meta.ccli_license)) };
}

function footerOf(footer: string | undefined): { footer?: string } {
    return footer ? { footer } : {};
}

// --- .sng ---

/** `.sng` of SongBeamer, as ChurchTools writes it: `#Key=Value` head, then sections apart by `---`, the first line of each its heading. */
export function readSng(text: string): SongSheet {
    const all = lines(text);
    const head: Record<string, string> = {};
    let start = 0;
    while (start < all.length && (all[start]!.startsWith('#') || !all[start]!.trim())) {
        const match = /^#([^=]+)=(.*)$/.exec(all[start]!.trim());
        if (match) head[match[1]!.trim().toLowerCase()] = match[2]!.trim();
        start++;
    }
    const sections: SheetSection[] = [];
    let block: string[] = [];
    const flush = (): void => {
        const rows = block.map((l) => l.trimEnd());
        while (rows.length && !rows[0]!.trim()) rows.shift();
        while (rows.length && !rows.at(-1)!.trim()) rows.pop();
        block = [];
        if (!rows.length) return;
        const heading = isHeading(rows[0]!);
        sections.push({
            label: heading ? translateHeading(rows[0]!) : '',
            lines: rows.slice(heading ? 1 : 0).map((text) => ({ chords: [], text })),
        });
    };
    for (const line of all.slice(start)) {
        if (line.trim() === '---') flush();
        else block.push(line);
    }
    flush();
    return { sections: finish(sections), ...footerOf(footerLine(head['(c)'], head.ccli, undefined)) };
}

// --- .txt ---

const FOOTER_LINE = /^(CCLI Song #|CCLI License #|\(c\)|For use solely)/i;

/**
 * The "Lyrics" export of SongSelect: title and authors up to the first blank line, then sections with a heading line and a blank line
 * between, at the end the block with the copyright and the CCLI numbers.
 */
export function readTxt(text: string): SongSheet {
    const all = lines(text).map((l) => l.trimEnd());
    const blank = all.findIndex((l) => !l.trim());
    const body = blank < 0 ? all : all.slice(blank + 1);
    const sections: SheetSection[] = [];
    const footer: string[] = [];
    let block: string[] = [];
    const flush = (): void => {
        const rows = block;
        block = [];
        if (!rows.length) return;
        if (footer.length || rows.some((l) => FOOTER_LINE.test(l.trim()))) {
            footer.push(...rows.map((l) => l.trim()).filter((l) => !/^for use solely/i.test(l)));
            return;
        }
        const heading = isHeading(rows[0]!);
        const section = { label: heading ? translateHeading(rows[0]!) : '', lines: rows.slice(heading ? 1 : 0).map((t): SheetLine => ({ chords: [], text: t })) };
        const previous = sections.at(-1);
        // A blank line inside a section: what follows belongs to it.
        if (!heading && previous) previous.lines.push(...section.lines);
        else sections.push(section);
    };
    for (const line of body) {
        if (line.trim()) block.push(line);
        else flush();
    }
    flush();
    return { sections: finish(sections), ...footerOf(footer.length ? footer.join(' · ') : undefined) };
}

/** Reads a file's text as the kind says. */
export function readSongSheet(text: string, kind: SheetKind): SongSheet {
    return kind === 'chordpro' ? readChordPro(text) : kind === 'sng' ? readSng(text) : readTxt(text);
}

// --- flow ---

/** A step of the flow of a song as the congregation writes it ("V1, C, V2, C"): the German heading and the number, if one is given. */
export interface FlowStep {
    heading: string;
    number?: string;
}

const FLOW_KINDS: [RegExp, string][] = [
    [/^(v|s|verse?|strophe)$/i, 'Strophe'],
    [/^(pre-?\s?chorus|pre|pc)$/i, 'Pre-Chorus'],
    [/^(chorus|refrain|ref|c)$/i, 'Refrain'],
    [/^(bridge|br|b)$/i, 'Bridge'],
    [/^intro$/i, 'Intro'],
    [/^(interlude|zwischenspiel)$/i, 'Zwischenspiel'],
    [/^(ending|outro|schluss)$/i, 'Schluss'],
    [/^tag$/i, 'Tag'],
    [/^instrumental$/i, 'Instrumental'],
];
// Longer names first: "Pre-Chorus" must not end at "Pre". A letter or digit on either side is no abbreviation ("bitte" is no "B").
const FLOW_TOKEN = String.raw`(?<![\p{L}\d])(?:verse?|strophe|pre-?\s?chorus|pre|pc|chorus|refrain|ref|bridge|br|intro|interlude|zwischenspiel|ending|outro|schluss|instrumental|tag|v|s|c|b)\s?(?:\d+[a-z]?)?(?![\p{L}\d])`;
const FLOW_SEPARATOR = String.raw`\s*[,\-/>|–→]\s*`;

/**
 * The flow a text names – the longest run of at least two abbreviations apart by `,` `-` `/` `>` `|` ("V1, C, V2, C, B, B, C"), in the
 * middle of other text too; `null` where there is none (Plan.md 121 H, G82). A verse needs its number: a bare "S" or "V" is no flow.
 */
export function readFlow(text: string | null | undefined): FlowStep[] | null {
    if (!text) return null;
    const run = new RegExp(`${FLOW_TOKEN}(?:${FLOW_SEPARATOR}${FLOW_TOKEN})+`, 'giu');
    const token = new RegExp(FLOW_TOKEN, 'giu');
    let best: FlowStep[] | null = null;
    for (const match of text.matchAll(run)) {
        const steps: FlowStep[] = [];
        for (const found of match[0].matchAll(token)) {
            const word = /^([^\d]*?)\s?(\d+[a-z]?)?$/i.exec(found[0].trim());
            if (!word) continue;
            const name = word[1]!.trim();
            const heading = FLOW_KINDS.find(([pattern]) => pattern.test(name))?.[1];
            if (!heading) continue;
            // "V" and "S" alone are too short to trust.
            if (heading === 'Strophe' && !word[2] && name.length === 1) continue;
            steps.push(word[2] ? { heading, number: word[2] } : { heading });
        }
        if (steps.length >= 2 && (!best || steps.length > best.length)) best = steps;
    }
    return best;
}

/** A part of the file: the pieces a long part was split into (Plan.md 121 G) stay together. */
interface FlowPart {
    heading: string;
    number?: string;
    sections: SheetSection[];
}

function flowParts(sheet: SongSheet): FlowPart[] {
    const parts: FlowPart[] = [];
    for (let i = 0; i < sheet.sections.length; ) {
        const section = sheet.sections[i]!;
        const piece = /^(.*) \((\d+)\/(\d+)\)$/.exec(section.label);
        const count = piece && piece[2] === '1' ? Number(piece[3]) : 1;
        const base = (piece && piece[2] === '1' ? piece[1]! : section.label).trim();
        const name = /^(.*?)(?:\s(\d+[a-z]?))?$/.exec(base)!;
        parts.push({ heading: name[1]!, ...(name[2] ? { number: name[2] } : {}), sections: sheet.sections.slice(i, i + count) });
        i += count;
    }
    return parts;
}

/**
 * The parts of the sheet in the order of the flow; a step finds its part by heading and number ("Refrain" in the file takes any number,
 * a step without number the first of its kind). Equal steps in a row are one, "2×" behind the heading; a step that finds no part falls
 * away. What the flow does not name is appended with `extra`. The sheet as it is where no step finds a part (Plan.md 121 H).
 */
export function applyFlow(sheet: SongSheet, flow: readonly FlowStep[]): SongSheet {
    const parts = flowParts(sheet);
    const steps: { part: FlowPart; times: number }[] = [];
    for (const step of flow) {
        const kind = parts.filter((p) => p.heading === step.heading);
        const part = step.number ? (kind.find((p) => p.number === step.number) ?? kind.find((p) => p.number === undefined)) : kind[0];
        if (!part) continue;
        const last = steps.at(-1);
        if (last?.part === part) last.times++;
        else steps.push({ part, times: 1 });
    }
    if (!steps.length) return sheet;
    const used = new Set(steps.map((s) => s.part));
    const sections = [
        ...steps.flatMap(({ part, times }) => part.sections.map((section) => ({ ...section, ...(times > 1 ? { label: `${section.label} ${times}×` } : {}) }))),
        ...parts.filter((p) => !used.has(p)).flatMap((p) => p.sections.map((section) => ({ ...section, extra: true }))),
    ];
    return { ...sheet, sections };
}

// --- segments ---

/** A piece of a line: the text from a chord to the next, with that chord above it; the first has none where text stands before the first chord. */
export interface SheetSegment {
    chord?: string;
    text: string;
}

export function lineSegments(line: SheetLine): SheetSegment[] {
    if (!line.chords.length) return [{ text: line.text }];
    const segments: SheetSegment[] = [];
    if (line.chords[0]!.at > 0) segments.push({ text: line.text.slice(0, line.chords[0]!.at) });
    line.chords.forEach((c, i) => {
        const end = line.chords[i + 1]?.at ?? line.text.length;
        segments.push({ chord: c.chord, text: line.text.slice(c.at, Math.max(c.at, end)) });
    });
    return segments;
}

/**
 * The segments cut between words, so that a long line breaks there too and not only at a chord (Plan.md 153). The first piece keeps the
 * chord and as many words as it is wide, else the chord would tear a gap into the text.
 */
export function breakableSegments(segments: readonly SheetSegment[]): SheetSegment[] {
    return segments.flatMap(({ chord, text }) => {
        const pieces: string[] = [];
        for (const word of text.match(/\s*\S+\s*|\s+/g) ?? [text]) {
            if (pieces.length === 1 && chord && pieces[0]!.length <= chord.length) pieces[0] += word;
            else pieces.push(word);
        }
        return pieces.map((piece, i) => (i === 0 && chord !== undefined ? { chord, text: piece } : { text: piece }));
    });
}

// --- transposing ---

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Target keys that are written with flats. */
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

function noteNumber(note: string): number {
    return (BASE[note[0]!]! + (note[1] === '#' ? 1 : note[1] === 'b' ? -1 : 0) + 12) % 12;
}

/** A key as ChurchTools writes it ("C", "Bb", "A#m"): its tonic as a number of half tones and whether it is minor; `null` where it is not one. */
export function parseKey(key: string | undefined | null): { tonic: number; minor: boolean } | null {
    const match = /^([A-G][#b]?)(m?)$/.exec((key ?? '').trim());
    return match ? { tonic: noteNumber(match[1]!), minor: match[2] === 'm' } : null;
}

// What may follow the root: the words of a chord ("m7", "maj9", "sus4"), anything in round brackets ("(add9)", "(2x)"), "/" before a
// number ("6/9") and every sign that is no letter. Other letters make it a word ("Fine", "Coda", "D.S."), which is not transposed.
const QUALITY = String.raw`(?:[Mm]a(?!dd|ug|lt)|MAJ?|[Mm]in?|MIN|[Dd]im|DIM|dom|aug|sus|add|omit|no|alt|[mMjobx°ø△Δ]|\([^()/]*\)|\((?![^()/]*\))|\/(?=\d)|[^\p{L}(/°])*`;
// The lookahead takes the name in one go, without trying it again in pieces: a broken file must not stall the screen.
const CHORD = new RegExp(String.raw`^([A-H][#b]?)(?=(${QUALITY}))\2(?:\/([A-H][#b]?))?$`, 'u');

/** Whether the file names the notes the German way: H is the note below C, and B the one below H. */
function isGerman(sheet: SongSheet): boolean {
    return /^H/.test(sheet.key ?? '') || sheet.sections.some((s) => s.lines.some((l) => l.chords.some((c) => /^H|\/H/.test(c.chord) && CHORD.test(c.chord))));
}

/** A note or key of a German file in the English way everything here counts in: "H" → "B", "B" → "Bb". */
function english(note: string): string {
    return note.replace(/^H/, 'B♮').replace(/^B(?![#b♮])/, 'Bb').replace('♮', '');
}

/** The other way round: "B" → "H", "Bbm" → "Bm". */
function inGerman(note: string): string {
    return note.startsWith('Bb') ? `B${note.slice(2)}` : note.replace(/^B/, 'H');
}

/** A chord moved by `shift` half tones, with its bass, in the naming of the file; what is no chord (a bar line, a word) stays. */
function shiftChord(chord: string, shift: number, flats: boolean, german: boolean): string {
    const match = CHORD.exec(chord);
    if (!match) return chord;
    const names = flats ? FLATS : SHARPS;
    const note = (n: string) => {
        const moved = names[(noteNumber(german ? english(n) : n) + shift) % 12]!;
        return german ? inGerman(moved) : moved;
    };
    return `${note(match[1]!)}${match[2]}${match[3] ? `/${note(match[3])}` : ''}`;
}

/**
 * The chords in the key of the arrangement – when the file's `{key}` and the key of the arrangement are both readable, of the
 * same mode (major or minor) and differ. Otherwise the sheet as it is.
 */
export function transposeSheet(sheet: SongSheet, target: string | undefined | null): SongSheet {
    const german = isGerman(sheet);
    const from = parseKey(german && sheet.key ? english(sheet.key) : sheet.key);
    const to = parseKey(target);
    if (!from || !to || from.minor !== to.minor || from.tonic === to.tonic) return sheet;
    const shift = (to.tonic - from.tonic + 12) % 12;
    const flats = FLAT_KEYS.has(target!.trim());
    return {
        ...sheet,
        key: german ? inGerman(target!.trim()) : target!.trim(),
        sections: sheet.sections.map((section) => ({
            ...section,
            lines: section.lines.map((line) => ({ ...line, chords: line.chords.map((c) => ({ ...c, chord: shiftChord(c.chord, shift, flats, german) })) })),
        })),
    };
}

// --- what the block shows ---

/** The song the block "Liedblatt" shows at the moment. */
export interface SongsheetPick {
    item: LiveItem;
    /** Not running yet: the next song, headed "Als Nächstes". */
    upcoming: boolean;
    /** Seconds the running song is given, for the pages; `null` where it does not run. */
    lengthSeconds: number | null;
    /** Tells one song of one event from another, so that the pages start over with a new one. */
    id: string;
    /** Chosen by the musicians (Plan.md 121 E): the index of the part to show big, clamped to the sheet where it is known. */
    section?: number;
    /** The first line of the chosen place in that part and the lines the phone steps by (Plan.md 159), as chosen. */
    line?: number;
    lines?: number;
}

/** The chosen place for the sheet drawn now: a part past its end is clamped, its line then counts no more. */
function chosenPlace(doc: Pick<ControlDoc, 'section' | 'line' | 'lines'>, sheet: SongSheet | null): Pick<SongsheetPick, 'section' | 'line' | 'lines'> {
    const section = sheet ? Math.max(0, Math.min(doc.section, sheet.sections.length - 1)) : doc.section;
    return {
        section,
        ...(doc.line !== undefined && section === doc.section ? { line: doc.line } : {}),
        ...(doc.lines !== undefined ? { lines: doc.lines } : {}),
    };
}

/**
 * The running point if it is a song; else the point right after it if that is a song (also one without a duration); before the start
 * the first point if it is a song.
 * A valid choice of the musicians (`control`, Plan.md 121 E) beats all that: that song, with the chosen part.
 * `null` where no song is left.
 */
export function songsheetPick(pick: AgendaPick | null, control?: ControlDoc): SongsheetPick | null {
    if (!pick) return null;
    const { event, position, phase } = pick;
    const last = event.items.length - 1;
    if (last < 1) return null;
    // ChurchTools' "– Ende –" stands behind the last point: no song is left to show – and no tip brings one back (user, 2026-11-11).
    if (phase !== 'upcoming' && position && position.index > last) return null;
    // Neither once no song is left from the running point on: the steering is over for this event (user, 2026-11-11).
    if (!songsLeft(pick)) return null;
    const chosen = control && controlItem(pick, control);
    if (chosen) {
        return {
            item: chosen,
            upcoming: false,
            lengthSeconds: null,
            id: `${event.eventId}:${control.itemIndex}`,
            ...chosenPlace(control, sheetOf(chosen)),
        };
    }
    const started = phase !== 'upcoming' && !!position && position.index > 0;
    const index = started ? Math.min(position!.index, last) : 0;
    let shown = started && event.items[index]!.song ? index : -1;
    // Only the point right after the running one – before the start the first point (user, 2026-11-11: a song further on confused).
    if (shown < 0 && index + 1 <= last && event.items[index + 1]!.song) shown = index + 1;
    if (shown < 0) return null;
    const item = event.items[shown]!;
    const running = started && shown === index;
    return {
        item,
        upcoming: !running,
        lengthSeconds: running && position ? item.duration + position.addSeconds : null,
        id: `${event.eventId}:${shown}`,
    };
}

/** The song the musicians chose for the rehearsal with the point the block draws it from; `item` is `null` where the song cannot be loaded. */
export interface RehearsalState {
    doc: RehearsalDoc;
    item: LiveItem | null;
}

/**
 * A choice of the rehearsal older than this counts as none: otherwise the next rehearsal would open with the song of last week. A
 * rehearsal does not last longer than an evening, and the musicians choose anew at every one.
 */
export const REHEARSAL_MAX_AGE_MS = 12 * 60 * 60 * 1000;

/** Whether the block takes its song from the rehearsal choice of the musicians (Plan.md 121, "Proben"); a block without `source` follows the agenda. */
export function isRehearsalSheet(block: Pick<Extract<Block, { type: 'songsheet' }>, 'source'>): boolean {
    return block.source === 'rehearsal';
}

/**
 * The rehearsal presentations (Plan.md 125 A): those with a song sheet of the source "Probe" in one of their slides, in the order of
 * `playlists`, also through an embedded presentation (Plan.md 120). `slides` are the slides as devices show them (templates expanded).
 */
export function rehearsalPlaylists<P extends { id: string; slideIds: readonly string[]; embeds?: readonly PlaylistEmbed[]; stage?: { width: number; height: number } }>(
    playlists: readonly P[],
    slides: readonly { id: string; blocks: readonly Block[] }[],
): P[] {
    const rehearsal = new Set(slides.filter((s) => s.blocks.some((b) => b.type === 'songsheet' && isRehearsalSheet(b))).map((s) => s.id));
    return playlists.filter((p) => shownSlideIds(p, playlists).some((id) => rehearsal.has(id)));
}

/**
 * The song of the rehearsal, with the part the musicians chose, the same way {@link songsheetPick} hands it to the block; `null` without
 * a choice, without a song to draw, or once the choice is older than {@link REHEARSAL_MAX_AGE_MS}. No agenda is read here.
 */
export function rehearsalPick(rehearsal: RehearsalState | null | undefined, nowMs: number): SongsheetPick | null {
    if (!rehearsal?.item || rehearsal.doc.ended) return null;
    const { doc, item } = rehearsal;
    if (!(nowMs - Date.parse(doc.at) <= REHEARSAL_MAX_AGE_MS)) return null;
    return {
        item,
        upcoming: false,
        lengthSeconds: null,
        id: `rehearsal:${doc.songId}:${doc.arrangementId}`,
        ...chosenPlace(doc, sheetOf(item)),
    };
}

/** Whether a song is still to come: from the running point on (it included), or anywhere before the start. */
export function songsLeft({ event, position, phase }: AgendaPick): boolean {
    const from = phase !== 'upcoming' && position && position.index > 0 ? position.index : 1;
    return event.items.slice(from).some((item) => item.song);
}

/** The song a choice of the musicians points at, if it still holds: the point is a song of this arrangement and the agenda did not switch since. */
function controlItem({ event, position }: AgendaPick, control: ControlDoc): LiveItem | null {
    if (control.eventId !== event.eventId || control.itemIndex < 1) return null;
    const item = event.items[control.itemIndex];
    if (!item?.song) return null;
    if (control.arrangementId !== undefined && control.arrangementId !== item.arrangementId) return null;
    // Not before the position is read: right after a reload nothing could outdate an old tip, and it flashed up (test, 2026-11-11).
    if (!position) return null;
    if (position.switchMs != null && !(Date.parse(control.at) > position.switchMs)) return null;
    // A tip from outside the window of the event is old: after a reset of the live agenda there is no switch to outdate it (test, 2026-11-11).
    const at = Date.parse(control.at);
    if (!(at >= event.startMs - POLL_BEFORE_MS && at <= event.endMs + POLL_AFTER_MS)) return null;
    return item;
}

/**
 * The sheet of an arrangement in its key, with the flow of the first of `texts` in which the steps find a part (Plan.md 121 H);
 * without such a text the sheet as it is.
 */
export function arrangementSheet(raw: SongSheet, key: string | undefined | null, texts: readonly (string | null | undefined)[]): SongSheet {
    const sheet = transposeSheet(raw, key);
    for (const text of texts) {
        const flow = readFlow(text);
        const applied = flow ? applyFlow(sheet, flow) : sheet;
        if (applied !== sheet) return applied;
    }
    return sheet;
}

/** The text of a song point with its chords in the key of the arrangement; `null` where the point has none. */
export function sheetOf(item: LiveItem): SongSheet | null {
    if (!item.sheet) return null;
    // The note at the point beats the description of the arrangement (Plan.md 121 H) – unless none of its steps finds a part.
    return arrangementSheet(item.sheet, item.songDetails?.key, [item.note, item.arrangementDescription]);
}

/** The least time a page of a running song stays. */
export const MIN_PAGE_SECONDS = 8;
/** A running song without a duration has no time to cut into pages: they turn round at this beat. */
export const UNTIMED_PAGE_SECONDS = 20;

/**
 * The page of a running song from the time that passed since it began: its length is cut into equal parts, none shorter than
 * `MIN_PAGE_SECONDS`. No wrap round – once the time is over the last page stays. `null` where there is no length to cut.
 */
export function sheetPage(elapsedSeconds: number, lengthSeconds: number, pages: number): { page: number; turnSeconds: number } | null {
    if (!(lengthSeconds > 0) || pages < 1) return null;
    const turnSeconds = Math.max(MIN_PAGE_SECONDS, lengthSeconds / pages);
    return { page: Math.min(pages - 1, Math.max(0, Math.floor(elapsedSeconds / turnSeconds))), turnSeconds };
}
