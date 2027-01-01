import { describe, expect, it } from 'vitest';
import type { ControlDoc } from './control';
import type { AgendaEvent, AgendaPick, LiveItem, LivePosition } from './live';
import { liveItems } from './live';
import { partTiles, readingParts, breakableSegments, applyFlow, arrangementSheet, lineSegments, pickSheetFile, readChordPro, readFlow, readSng, readSongSheet, readTxt, sheetKind, sheetOf, sheetPage, songFileStatus, songsLeft, songsheetPick, rehearsalPick, isRehearsalSheet, rehearsalPlaylists, REHEARSAL_MAX_AGE_MS, transposeSheet, pieceIndex, piecesOf, shownLines, shownPieces, type SheetSection, type SongSheet } from './songsheet';

// Own texts in the build of the files of SongSelect (G82): sections as `{comment: …}`, bar lines in brackets; `.sng` with byte order mark and `#` head;
// `.txt` with title and authors above and the block with the CCLI numbers below.
const CHORDPRO = `{title: Erfundenes Lied}
{artist: Erika Muster}
{key: G}
{time: 4/4}
{tempo: 72}
{ccli_license: 123456}
{ccli: 7654321}
{copyright: 2024 Beispiel Musik}
{comment: Verse 1}
[G]Der Morgen [D]bricht herein
[Em]Wir sin[C]gen laut
[|] [G] [D] [||:] [Em] [C] [:||]

{comment: Chorus 1}
[C]Hallelu[G]ja

{comment: Misc 1}
(Bridge)
Nur Text hier
{new_page}
{flow: V1 C1}
`;

const SNG = `﻿#LangCount=1
#Title=Erfundenes Lied
#Author=Erika Muster
#CCLI=7654321
#(c)=2024 Beispiel Musik
#VerseOrder=Verse 1,Chorus 1
---
Verse 1
Der Morgen bricht herein
Wir singen laut
---
Chorus 1
Halleluja
`;

const TXT = `Erfundenes Lied
Erika Muster

Verse 1
Der Morgen bricht herein
Wir singen laut

Chorus 1
Halleluja
(REPEAT)

Misc 1
(Interlude)
Ohne Worte

CCLI Song #7654321
(c) 2024 Beispiel Musik
For use solely with the SongSelect Terms of Use. All rights reserved. www.ccli.com
CCLI License #123456
`;

describe('readChordPro (Plan.md 121 B)', () => {
    const sheet = readChordPro(CHORDPRO);

    it('takes the key and the sections from comments, with German headings', () => {
        expect(sheet.key).toBe('G');
        expect(sheet.sections.map((s) => s.label)).toEqual(['Strophe 1', 'Refrain 1', 'Bridge']);
    });

    it('puts the chords above the syllable and keeps bar lines as signs', () => {
        const [first, second, bars] = sheet.sections[0]!.lines;
        expect(first).toEqual({ text: 'Der Morgen bricht herein', chords: [{ at: 0, chord: 'G' }, { at: 11, chord: 'D' }] });
        expect(second!.chords.map((c) => c.chord)).toEqual(['Em', 'C']);
        expect(bars!.chords.map((c) => c.chord)).toEqual(['|', 'G', 'D', '‖:', 'Em', 'C', ':‖']);
    });

    it('takes the heading of "Misc" from the brackets and drops that line', () => {
        expect(sheet.sections[2]!.lines.map((l) => l.text)).toEqual(['Nur Text hier']);
    });

    it('makes the footer from copyright and the CCLI numbers, and leaves other directives out', () => {
        expect(sheet.footer).toBe('© 2024 Beispiel Musik · CCLI-Liednummer 7654321 · CCLI-Lizenznummer 123456');
        expect(JSON.stringify(sheet)).not.toContain('new_page');
    });

    it('reads {start_of_*} and {soc}, and a blank line ends a section', () => {
        const read = readChordPro('{start_of_verse: Strophe 2}\n[C]Eins\n{end_of_verse}\n{soc}\n[F]Zwei\n{eoc}\n\n[G]Drei');
        expect(read.sections.map((s) => s.label)).toEqual(['Strophe 2', 'Refrain', '']);
        expect(read.sections[2]!.lines[0]!.text).toBe('Drei');
    });

    it('takes "[Chorus]" alone on a line and German names as headings, and leaves out directives it cannot read', () => {
        const read = readChordPro('[Chorus]\n[G]Eins\n\n{comment: Vers 2}\n{textsize-x 12}\n[G]Zwei\n\n[Zwischenspiel:]\n[G] [D]');
        expect(read.sections.map((s) => s.label)).toEqual(['Refrain', 'Strophe 2', 'Zwischenspiel']);
        expect(read.sections.map((s) => s.lines.length)).toEqual([1, 1, 1]);
    });

    it('splits a part over four lines into pieces of equal size (Plan.md 121 G)', () => {
        const lines = (n: number) => Array.from({ length: n }, (_, i) => `[C]Zeile ${i + 1}`).join('\n');
        const read = readChordPro(`{comment: Refrain}\n${lines(8)}\n\n{comment: Strophe 1}\n${lines(4)}\n\n${lines(10)}`);
        expect(read.sections.map((s) => s.label)).toEqual(['Refrain (1/2)', 'Refrain (2/2)', 'Strophe 1', '', '', '']);
        expect(read.sections.map((s) => s.lines.length)).toEqual([4, 4, 4, 4, 3, 3]);
        expect(read.sections[1]!.lines[0]!.text).toBe('Zeile 5');
    });
});

describe('readSng', () => {
    const sheet = readSng(SNG);

    it('drops the byte order mark and the head, and reads sections apart by ---', () => {
        expect(sheet.sections.map((s) => s.label)).toEqual(['Strophe 1', 'Refrain 1']);
        expect(sheet.sections[0]!.lines.map((l) => l.text)).toEqual(['Der Morgen bricht herein', 'Wir singen laut']);
        expect(sheet.sections[0]!.lines.every((l) => l.chords.length === 0)).toBe(true);
    });

    it('knows German headings', () => {
        const read = readSng('#Title=x\n---\nVers 1\nEins\n---\nVorspiel\nZwei\n---\nSchluss:\nDrei\n---\nVersöhnt\nVier');
        expect(read.sections.map((s) => s.label)).toEqual(['Strophe 1', 'Intro', 'Schluss', '']);
        expect(read.sections[3]!.lines.map((l) => l.text)).toEqual(['Versöhnt', 'Vier']);
    });

    it('makes the footer from #(c) and #CCLI', () => {
        expect(sheet.footer).toBe('© 2024 Beispiel Musik · CCLI-Liednummer 7654321');
    });
});

describe('readTxt', () => {
    const sheet = readTxt(TXT);

    it('leaves out title and authors and splits at the known headings', () => {
        expect(sheet.sections.map((s) => s.label)).toEqual(['Strophe 1', 'Refrain 1', 'Zwischenspiel']);
        expect(sheet.sections[1]!.lines.map((l) => l.text)).toEqual(['Halleluja', '(REPEAT)']);
        expect(sheet.sections[2]!.lines.map((l) => l.text)).toEqual(['Ohne Worte']);
    });

    it('takes the block at the end as the footer, without the notice of use', () => {
        expect(sheet.footer).toBe('CCLI Song #7654321 · (c) 2024 Beispiel Musik · CCLI License #123456');
    });
});

describe('files', () => {
    it('knows the kind by the ending, case-insensitive', () => {
        expect(sheetKind('Lied.CHO')).toBe('chordpro');
        expect(sheetKind('lied.chopro')).toBe('chordpro');
        expect(sheetKind('lied.Crd')).toBe('chordpro');
        expect(sheetKind('Lied.SNG')).toBe('sng');
        expect(sheetKind('lied.txt')).toBe('txt');
        expect(sheetKind('lied.pro')).toBeNull();
        expect(sheetKind('lied.pdf')).toBeNull();
    });

    it('picks ChordPro before .sng before .txt', () => {
        const files = [{ name: 'a.pdf' }, { name: 'a.txt' }, { name: 'a.sng' }, { name: 'a.chordpro' }];
        expect(pickSheetFile(files)?.file.name).toBe('a.chordpro');
        expect(pickSheetFile(files.slice(0, 3))?.file.name).toBe('a.sng');
        expect(pickSheetFile(files.slice(0, 2))?.kind).toBe('txt');
        expect(pickSheetFile(files.slice(0, 1))).toBeNull();
    });

    it('reads by kind', () => {
        expect(readSongSheet(SNG, 'sng').sections).toHaveLength(2);
    });
});

describe('lineSegments', () => {
    it('cuts the text at the chords; text before the first chord has none', () => {
        expect(lineSegments({ text: 'Der Morgen', chords: [{ at: 4, chord: 'G' }] })).toEqual([{ text: 'Der ' }, { chord: 'G', text: 'Morgen' }]);
        expect(lineSegments({ text: 'Text', chords: [] })).toEqual([{ text: 'Text' }]);
    });
});

describe('transposeSheet', () => {
    const sheet = (key: string, chords: string[]): SongSheet => ({ key, sections: [{ label: '', lines: [{ text: '', chords: chords.map((chord, at) => ({ at, chord })) }] }] });
    const chords = (s: SongSheet) => s.sections[0]!.lines[0]!.chords.map((c) => c.chord);

    it('moves chords with their bass and keeps the rest of the name', () => {
        const moved = transposeSheet(sheet('G', ['G', 'D/F#', 'Em7', 'Csus4', 'Dadd9']), 'A');
        expect(chords(moved)).toEqual(['A', 'E/G#', 'F#m7', 'Dsus4', 'Eadd9']);
        expect(moved.key).toBe('A');
    });

    it('writes flats in a flat key and sharps in a sharp key', () => {
        expect(chords(transposeSheet(sheet('C', ['C', 'F', 'G', 'Am']), 'F'))).toEqual(['F', 'Bb', 'C', 'Dm']);
        expect(chords(transposeSheet(sheet('C', ['C', 'F', 'G', 'Am']), 'D'))).toEqual(['D', 'G', 'A', 'Bm']);
        expect(chords(transposeSheet(sheet('Am', ['Am', 'Dm']), 'Dm'))).toEqual(['Dm', 'Gm']);
        expect(chords(transposeSheet(sheet('C', ['C', 'G/B']), 'Bb'))).toEqual(['Bb', 'F/A']);
    });

    it('moves minor keys among themselves and takes ChurchTools spellings', () => {
        expect(chords(transposeSheet(sheet('Em', ['Em', 'C', 'G']), 'A#m'))).toEqual(['A#m', 'F#', 'C#']);
    });

    it('leaves bar lines and anything unreadable as it is', () => {
        expect(chords(transposeSheet(sheet('G', ['|', 'G', '‖:', 'N.C.']), 'A'))).toEqual(['|', 'A', '‖:', 'N.C.']);
    });

    it('moves chords with a slash in their name, and leaves words in brackets alone', () => {
        const names = ['Cma7', 'CDim', 'C^7', 'Cm7♭5', 'Cm7–5', 'C!', 'D (2x)', 'G (hold)', 'Gx2', 'Cmadd9', 'Cmin7', 'C6/9', 'Am7/G', 'Bm7b5', 'Gmaj7', 'Asus4(add9)', 'D°', 'C6/9/E'];
        expect(chords(transposeSheet(sheet('G', names), 'A'))).toEqual(['Dma7', 'DDim', 'D^7', 'Dm7♭5', 'Dm7–5', 'D!', 'E (2x)', 'A (hold)', 'Ax2', 'Dmadd9', 'Dmin7', 'D6/9', 'Bm7/A', 'C#m7b5', 'Amaj7', 'Bsus4(add9)', 'E°', 'D6/9/F#']);
        // A broken file must not stall the screen.
        const broken = `C${'mino'.repeat(2000)}Q`;
        expect(chords(transposeSheet(sheet('G', [broken]), 'A'))).toEqual([broken]);
        const words = ['Chorus', 'Coda', 'Fine', 'Bridge', 'Drums', 'D.S.', 'Break', 'Hier'];
        expect(chords(transposeSheet(sheet('G', words), 'A'))).toEqual(words);
    });

    it('reads and writes the German names of the notes where the file uses them: H, and B for the note below', () => {
        expect(chords(transposeSheet(sheet('G', ['G', 'Hm', 'D/H', 'B']), 'A'))).toEqual(['A', 'C#m', 'E/C#', 'C']);
        expect(chords(transposeSheet(sheet('C', ['Am', 'H7', 'F']), 'D'))).toEqual(['Hm', 'C#7', 'G']);
        expect(chords(transposeSheet(sheet('H', ['H', 'E', 'F#']), 'Bb'))).toEqual(['B', 'Eb', 'F']);
        // The key at the top is written the same way.
        expect(['B', 'Bb', 'Bm', 'A'].map((key) => transposeSheet(sheet(key === 'Bm' ? 'Em' : 'G', ['G', 'Hm']), key).key)).toEqual(['H', 'B', 'Hm', 'A']);
        // Without an H in the file, B stays the English note.
        expect(chords(transposeSheet(sheet('G', ['B', 'Bm']), 'A'))).toEqual(['C#', 'C#m']);
    });

    it('does not transpose between major and minor, equal or unreadable keys', () => {
        const original = sheet('G', ['G']);
        expect(transposeSheet(original, 'Am')).toBe(original);
        expect(transposeSheet(original, 'G')).toBe(original);
        expect(transposeSheet(original, 'H')).toBe(original);
        expect(transposeSheet(original, undefined)).toBe(original);
        const keyless = { ...original, key: undefined };
        expect(transposeSheet(keyless, 'A')).toBe(keyless);
    });
});

describe('songsheetPick – which song the block shows', () => {
    const song = (title: string, duration: number, sheet?: SongSheet): LiveItem => ({ ...liveItems([{ type: 'song', duration, song: { title, key: 'A' } }])[1]!, ...(sheet ? { sheet } : {}) });
    const talk = (title: string): LiveItem => liveItems([{ title, duration: 600 }])[1]!;
    const placeholder = liveItems([])[0]!;
    const event = (items: LiveItem[]): AgendaEvent => ({ eventId: 7, calendarId: 1, startMs: 0, endMs: 1, items: [placeholder, ...items] });
    const at = (index: number): LivePosition => ({ index, set: true, switchMs: 0, addSeconds: 30, offsetMs: 0 });
    const pick = (items: LiveItem[], index: number | null): AgendaPick => ({
        event: event(items),
        position: index === null ? undefined : at(index),
        phase: index === null ? 'upcoming' : 'live',
    });
    const items = [talk('Begrüßung'), song('Erstes', 240), talk('Predigt'), song('Zweites', 0)];

    it('shows nothing, not even for a tip, once no song is left from the running point on (user, 2026-11-11)', () => {
        const tail = [song('Erstes', 240), talk('Predigt'), talk('Segen')];
        const tip: ControlDoc = { eventId: 7, itemIndex: 1, section: 0, at: '1970-01-01T00:00:00.500Z' };
        expect(songsheetPick(pick(tail, 1))).not.toBeNull();
        expect(songsheetPick(pick(tail, 2))).toBeNull();
        expect(songsheetPick(pick(tail, 2), tip)).toBeNull();
        expect(songsLeft(pick(tail, 1))).toBe(true);
        expect(songsLeft(pick(tail, 3))).toBe(false);
        expect(songsLeft(pick(tail, null))).toBe(true);
    });

    it('shows no song behind the last point – ChurchTools\' "– Ende –"', () => {
        expect(songsheetPick({ ...pick(items, items.length + 1), phase: 'ended' })).toBeNull();
        // Not even with a fresh tip: a stray tap after the end must not bring a song back (user, 2026-11-11).
        const tip: ControlDoc = { eventId: 7, itemIndex: 2, section: 0, at: '1970-01-01T00:00:00.500Z' };
        expect(songsheetPick({ ...pick(items, items.length + 1), phase: 'ended' }, tip)).toBeNull();
    });

    it('shows the running song with its length', () => {
        const shown = songsheetPick(pick(items, 2));
        expect(shown).toMatchObject({ upcoming: false, lengthSeconds: 270, id: '7:2' });
        expect(shown!.item.title).toBe('Erstes');
    });

    it('shows the next song, also one without a duration, while another point runs', () => {
        const shown = songsheetPick(pick(items, 3));
        expect(shown).toMatchObject({ upcoming: true, lengthSeconds: null });
        expect(shown!.item.title).toBe('Zweites');
    });

    it('shows a song only when it runs or is the very next point – before the start the first point (user, 2026-11-11)', () => {
        // "Begrüßung" comes first: no song yet, also not "Erstes" behind it.
        expect(songsheetPick(pick(items, null))).toBeNull();
        expect(songsheetPick(pick(items, 0))).toBeNull();
        // A song as first point is shown before the start.
        expect(songsheetPick(pick(items.slice(1), null))!.item.title).toBe('Erstes');
        // While "Begrüßung" runs, "Erstes" is next.
        expect(songsheetPick(pick(items, 1))).toMatchObject({ upcoming: true });
        // While "Erstes" runs nothing of "Zweites" two points on.
        expect(songsheetPick(pick([talk('Begrüßung'), talk('Lesung'), song('Erstes', 240)], 1))).toBeNull();
    });

    it('shows nothing when no song is left or there is none', () => {
        expect(songsheetPick(pick(items, 4))!.item.title).toBe('Zweites');
        expect(songsheetPick(pick([talk('Segen')], 1))).toBeNull();
        expect(songsheetPick(null)).toBeNull();
    });

    describe('with a choice of the musicians (Plan.md 121 E)', () => {
        const sheet: SongSheet = { sections: [{ label: 'A', lines: [] }, { label: 'B', lines: [] }] };
        const withArrangement = (item: LiveItem, arrangementId: number): LiveItem => ({ ...item, arrangementId });
        const list = [talk('Begrüßung'), withArrangement(song('Erstes', 240, sheet), 4), talk('Predigt'), song('Zweites', 0)];
        const control = (extra: Partial<ControlDoc> = {}): ControlDoc => ({ eventId: 7, itemIndex: 2, arrangementId: 4, section: 1, at: '1970-01-01T00:00:10Z', ...extra });

        it('shows the chosen song and part, whatever the agenda runs', () => {
            const shown = songsheetPick(pick(list, 1), control());
            expect(shown).toMatchObject({ upcoming: false, lengthSeconds: null, id: '7:2', section: 1 });
            expect(shown!.item.title).toBe('Erstes');
        });

        it('clamps the part to the sheet, and takes it as it is without one', () => {
            expect(songsheetPick(pick(list, 1), control({ section: 9 }))!.section).toBe(1);
            expect(songsheetPick(pick(list, 1), control({ itemIndex: 4, arrangementId: undefined, section: 9 }))!.section).toBe(9);
        });

        it('is void once the live agenda switched after the choice', () => {
            const late: AgendaPick = { ...pick(list, 3), position: { index: 3, set: true, switchMs: 20_000, addSeconds: 0, offsetMs: 0 } };
            expect(songsheetPick(late, control())!.section).toBeUndefined();
            expect(songsheetPick(late, control({ at: '1970-01-01T00:00:30Z' }))!.section).toBe(1);
        });

        it('waits for the position: right after a reload an old tip must not flash up', () => {
            expect(songsheetPick({ ...pick(list, 1), position: undefined }, control())?.section).toBeUndefined();
        });

        it('is void when given outside the window of the event – after a reset of the live agenda nothing else outdates it', () => {
            // The event runs from 0 to 1 ms: a tip three hours later, or an hour before, no longer counts.
            const reset: AgendaPick = { ...pick(list, 1), position: undefined, phase: 'upcoming' };
            expect(songsheetPick(reset, control({ at: '1970-01-01T03:00:00Z' }))?.section).toBeUndefined();
            expect(songsheetPick(reset, control({ at: '1969-12-31T23:00:00Z' }))?.section).toBeUndefined();
        });

        it('is void for a wrong index, a point that is no song, another arrangement or another event', () => {
            for (const wrong of [{ itemIndex: 9 }, { itemIndex: 0 }, { itemIndex: 3 }, { arrangementId: 5 }, { eventId: 8 }]) {
                expect(songsheetPick(pick(list, 1), control(wrong))!.section).toBeUndefined();
            }
        });
    });

    it('gives the sheet in the key of the arrangement', () => {
        const sheet: SongSheet = { key: 'G', sections: [{ label: '', lines: [{ text: 'x', chords: [{ at: 0, chord: 'G' }] }] }] };
        expect(sheetOf(song('Lied', 0, sheet))!.sections[0]!.lines[0]!.chords[0]!.chord).toBe('A');
        expect(sheetOf(song('Lied', 0))).toBeNull();
    });
});

describe('sheetPage – the page of a running song from its time', () => {
    it('starts on the first page and goes on in equal parts', () => {
        expect(sheetPage(0, 240, 3)).toEqual({ page: 0, turnSeconds: 80 });
        expect(sheetPage(100, 240, 3)?.page).toBe(1);
        expect(sheetPage(200, 240, 3)?.page).toBe(2);
    });

    it('lets no page last less than 8 seconds', () => {
        expect(sheetPage(9, 20, 4)).toEqual({ page: 1, turnSeconds: 8 });
    });

    it('stays on the last page once the time is over, and on the first before it', () => {
        expect(sheetPage(900, 240, 3)?.page).toBe(2);
        expect(sheetPage(-5, 240, 3)?.page).toBe(0);
    });

    it('has no page without a length', () => {
        expect(sheetPage(10, 0, 3)).toBeNull();
    });
});

describe('songFileStatus (Plan.md 121)', () => {
    it('tells chords, lyrics only, PDF only and nothing', () => {
        expect(songFileStatus([{ name: 'a.pdf' }, { name: 'a.chordpro' }])).toBe('chords');
        expect(songFileStatus([{ name: 'a.pdf' }, { name: 'A.SNG' }])).toBe('lyrics');
        expect(songFileStatus([{ name: 'a.txt' }])).toBe('lyrics');
        expect(songFileStatus([{ name: 'Noten.PDF' }])).toBe('pdf');
        expect(songFileStatus([{ name: 'a.mp3' }, { name: null }])).toBe('none');
        expect(songFileStatus([])).toBe('none');
    });
});

describe('readFlow (Plan.md 121 H)', () => {
    const v = (n: string) => ({ heading: 'Strophe', number: n });
    const C = { heading: 'Refrain' };
    const B = { heading: 'Bridge' };
    it('reads the spellings of the congregation', () => {
        expect(readFlow('V1, C, V2, C')).toEqual([v('1'), C, v('2'), C]);
        expect(readFlow('V1, C, V2, C, B, B, C')).toEqual([v('1'), C, v('2'), C, B, B, C]);
        expect(readFlow('V1, PRE, C, V2, C')).toEqual([v('1'), { heading: 'Pre-Chorus' }, C, v('2'), C]);
        expect(readFlow('Vers 1, Refrain, Vers 2')).toEqual([v('1'), C, v('2')]);
        expect(readFlow('C,V1, C, V2, C')).toEqual([C, v('1'), C, v('2'), C]);
        expect(readFlow('Tag, C, B, Tag')).toEqual([{ heading: 'Tag' }, C, B, { heading: 'Tag' }]);
        expect(readFlow('V1, V2, C, V3, C, V4, C, Schluss')).toEqual([v('1'), v('2'), C, v('3'), C, v('4'), C, { heading: 'Schluss' }]);
    });
    it('finds the flow in the middle of other text', () => {
        expect(readFlow('Bitte langsam. Ablauf: v1 - c - v2 - c, dann Ende')).toEqual([v('1'), C, v('2'), C]);
        expect(readFlow('Pre-Chorus / Chorus')).toEqual([{ heading: 'Pre-Chorus' }, C]);
    });
    it('gives null where no flow stands', () => {
        expect(readFlow('Wir singen es langsam, bitte')).toBeNull();
        expect(readFlow('C')).toBeNull();
        expect(readFlow('')).toBeNull();
        expect(readFlow(undefined)).toBeNull();
    });
});

describe('applyFlow (Plan.md 121 H)', () => {
    const part = (label: string): SheetSection => ({ label, lines: [{ chords: [], text: label }] });
    const sheet: SongSheet = { key: 'G', footer: 'f', sections: ['Strophe 1', 'Strophe 2', 'Refrain', 'Bridge (1/2)', 'Bridge (2/2)', 'Schluss'].map(part) };
    const labels = (s: SongSheet) => s.sections.map((p) => p.label + (p.extra ? '*' : ''));
    const flow = (text: string) => readFlow(text)!;
    it('orders the parts and appends what the flow leaves out', () => {
        expect(labels(applyFlow(sheet, flow('V1, C, V2, C')))).toEqual(['Strophe 1', 'Refrain', 'Strophe 2', 'Refrain', 'Bridge (1/2)*', 'Bridge (2/2)*', 'Schluss*']);
        expect(applyFlow(sheet, flow('V1, C')).footer).toBe('f');
    });
    it('makes equal steps in a row one with "2×"', () => {
        expect(labels(applyFlow(sheet, flow('V1, C, C, V2')))).toEqual(['Strophe 1', 'Refrain 2×', 'Strophe 2', 'Bridge (1/2)*', 'Bridge (2/2)*', 'Schluss*']);
    });
    it('takes all pieces of a split part along', () => {
        expect(labels(applyFlow(sheet, flow('V1, B, B, C')))).toEqual(['Strophe 1', 'Bridge (1/2) 2×', 'Bridge (2/2) 2×', 'Refrain', 'Strophe 2*', 'Schluss*']);
    });
    it('drops steps that find no part and keeps the sheet where none does', () => {
        expect(labels(applyFlow(sheet, flow('V1, V5, C')))).toEqual(['Strophe 1', 'Refrain', 'Strophe 2*', 'Bridge (1/2)*', 'Bridge (2/2)*', 'Schluss*']);
        expect(applyFlow(sheet, flow('Intro, Tag'))).toBe(sheet);
    });
    it('lets a part without number take any number', () => {
        expect(labels(applyFlow(sheet, flow('C2, V1')))).toEqual(['Refrain', 'Strophe 1', 'Strophe 2*', 'Bridge (1/2)*', 'Bridge (2/2)*', 'Schluss*']);
    });
});

describe('sheetOf with a flow (Plan.md 121 H)', () => {
    const sheet: SongSheet = { sections: ['Strophe 1', 'Refrain', 'Strophe 2'].map((label) => ({ label, lines: [] })) };
    const item = (extra: Partial<LiveItem>): LiveItem => ({ ...liveItems([{ type: 'song', duration: 0, song: { title: 'Lied' } }])[1]!, sheet, ...extra });
    it('takes the note before the description', () => {
        const got = sheetOf(item({ note: 'V2, C', arrangementDescription: 'V1, C, V2' }))!;
        expect(got.sections.map((s) => s.label)).toEqual(['Strophe 2', 'Refrain', 'Strophe 1']);
    });
    it('takes the description where the note names no flow, and the file order without both', () => {
        expect(sheetOf(item({ note: 'leise', arrangementDescription: 'C, V1' }))!.sections.map((s) => s.label)).toEqual(['Refrain', 'Strophe 1', 'Strophe 2']);
        expect(sheetOf(item({}))).toBe(sheet);
    });
    it('takes the description where no step of the note finds a part', () => {
        expect(sheetOf(item({ note: 'B, Tag, B', arrangementDescription: 'C, V1' }))!.sections.map((s) => s.label)).toEqual(['Refrain', 'Strophe 1', 'Strophe 2']);
    });
});

describe('arrangementSheet (Plan.md 121, "Proben")', () => {
    const sheet: SongSheet = { key: 'G', sections: ['Strophe 1', 'Refrain', 'Strophe 2'].map((label) => ({ label, lines: [{ chords: [{ at: 0, chord: 'G' }], text: 'x' }] })) };
    it('transposes to the key and takes the first text with a flow', () => {
        const got = arrangementSheet(sheet, 'A', ['leise', 'C, V1'])!;
        expect(got.key).toBe('A');
        expect(got.sections.map((s) => s.label)).toEqual(['Refrain', 'Strophe 1', 'Strophe 2']);
        expect(got.sections[0]!.lines[0]!.chords[0]!.chord).toBe('A');
    });
    it('gives the sheet as it is without key and flow', () => {
        expect(arrangementSheet(sheet, undefined, [undefined, null])).toBe(sheet);
    });
});

describe('rehearsalPick – the song of the source "Probe" (Plan.md 121, "Proben")', () => {
    const NOW = Date.parse('2026-11-13T19:00:00Z');
    const sheet: SongSheet = { sections: ['Strophe 1', 'Refrain'].map((label) => ({ label, lines: [{ chords: [], text: 'x' }] })) };
    const item: LiveItem = { title: 'Lied', duration: 0, song: true, beforeEvent: false, sheet };
    const doc = (extra: object = {}) => ({ kind: 'rehearsal' as const, songId: 7, arrangementId: 70, section: 1, at: new Date(NOW - 60_000).toISOString(), ...extra });

    it('shows the chosen part of the song, never "next", never timed', () => {
        expect(rehearsalPick({ doc: doc(), item }, NOW)).toMatchObject({ item, upcoming: false, lengthSeconds: null, id: 'rehearsal:7:70', section: 1 });
        expect(rehearsalPick({ doc: doc({ section: 9 }), item }, NOW)!.section).toBe(1);
    });

    it('shows nothing without a choice or a song, and nothing from a choice older than twelve hours', () => {
        expect(rehearsalPick(undefined, NOW)).toBeNull();
        expect(rehearsalPick({ doc: doc(), item: null }, NOW)).toBeNull();
        expect(rehearsalPick({ doc: doc({ at: new Date(NOW - REHEARSAL_MAX_AGE_MS - 1).toISOString() }), item }, NOW)).toBeNull();
        expect(rehearsalPick({ doc: doc({ at: new Date(NOW - REHEARSAL_MAX_AGE_MS + 1000).toISOString() }), item }, NOW)).not.toBeNull();
    });

    it('is apart from the agenda in both directions, and a block without a source reads as the agenda', () => {
        const song = liveItems([{ type: 'song', duration: 240, song: { title: 'Erstes', key: 'A' } }])[1]!;
        const agenda: AgendaPick = { event: { eventId: 7, calendarId: 1, startMs: 0, endMs: 1, items: [liveItems([])[0]!, song] }, position: { index: 1, set: true, switchMs: 0, addSeconds: 0, offsetMs: 0 }, phase: 'live' };
        const before = songsheetPick(agenda);
        // A rehearsal choice does not change what the agenda shows …
        rehearsalPick({ doc: doc(), item }, NOW);
        expect(songsheetPick(agenda)).toEqual(before);
        // … and a tip of an event does not change the rehearsal.
        const tip: ControlDoc = { eventId: 7, itemIndex: 1, section: 3, at: '1970-01-01T00:00:00.500Z' };
        songsheetPick(agenda, tip);
        expect(rehearsalPick({ doc: doc(), item }, NOW)).toMatchObject({ section: 1, id: 'rehearsal:7:70' });
        expect(isRehearsalSheet({})).toBe(false);
        expect(isRehearsalSheet({ source: 'agenda' })).toBe(false);
        expect(isRehearsalSheet({ source: 'rehearsal' })).toBe(true);
    });
});

describe('rehearsalPlaylists (Plan.md 125 A)', () => {
    const sheet = (source?: 'agenda' | 'rehearsal') => ({ id: 'b', type: 'songsheet', x: 0, y: 0, width: 10, height: 10, ...(source ? { source } : {}) }) as never;
    const text = { id: 't', type: 'text', x: 0, y: 0, width: 10, height: 10 } as never;
    const slides = [
        { id: 's-rehearsal', blocks: [text, sheet('rehearsal')] },
        { id: 's-agenda', blocks: [sheet('agenda')] },
        { id: 's-default', blocks: [sheet()] },
        { id: 's-text', blocks: [text] },
    ];

    it('finds the presentations with a rehearsal sheet in one of their slides, in order', () => {
        const playlists = [
            { id: 'a', slideIds: ['s-agenda', 's-default', 's-text'] },
            { id: 'b', slideIds: ['s-text', 's-rehearsal'] },
            { id: 'c', slideIds: ['s-rehearsal'] },
            { id: 'd', slideIds: [] },
            { id: 'e', slideIds: ['gone'] },
        ];
        expect(rehearsalPlaylists(playlists, slides).map((p) => p.id)).toEqual(['b', 'c']);
    });
    it('finds none without slides', () => {
        expect(rehearsalPlaylists([{ id: 'a', slideIds: ['s-rehearsal'] }], [])).toEqual([]);
    });
    it('finds a presentation that embeds one (Plan.md 120)', () => {
        const playlists = [
            { id: 'outer', slideIds: ['s-text'], embeds: [{ playlistId: 'c', position: 1 }] },
            { id: 'c', slideIds: ['s-rehearsal'] },
        ];
        expect(rehearsalPlaylists(playlists, slides).map((p) => p.id)).toEqual(['outer', 'c']);
    });
});

describe('breakableSegments (Plan.md 153)', () => {
    it('cuts a long segment between its words, the chord stays over the first, and no letter is lost', () => {
        const pieces = breakableSegments([{ chord: 'A', text: 'There is a wonder ' }, { chord: 'B', text: 'calling' }]);
        expect(pieces).toEqual([{ chord: 'A', text: 'There ' }, { text: 'is ' }, { text: 'a ' }, { text: 'wonder ' }, { chord: 'B', text: 'calling' }]);
    });

    it('keeps short words together under a wide chord, and a chord without text as it is', () => {
        expect(breakableSegments([{ chord: 'C#m7', text: 'I am free' }])).toEqual([{ chord: 'C#m7', text: 'I am ' }, { text: 'free' }]);
        expect(breakableSegments([{ chord: '|', text: '' }, { chord: 'E', text: ' ' }])).toEqual([{ chord: '|', text: '' }, { chord: 'E', text: ' ' }]);
    });
});

describe('piecesOf – as many lines as the block shows (Plan.md 159)', () => {
    /** A ChordPro song with one part of `count` lines under "Strophe" and a second one under "Bridge". */
    const song = (count: number) => readChordPro(`{c: Verse}\n${Array.from({ length: count }, (_, i) => `a${i}`).join('\n')}\n\n{c: Bridge}\nb0\nb1`);
    const told = (sheet: SongSheet, lines: number) => piecesOf(sheet, lines).map((p) => `${p.label}: ${p.lines.map((l) => l.text).join(' ')}`);

    it('leaves the parts of the sheet as they are with four lines, each with its place', () => {
        const sheet = song(6);
        expect(piecesOf(sheet)).toEqual(sheet.sections.map((section, i) => ({ ...section, from: { section: i, line: 0 } })));
        expect(sheet.sections.map((s) => s.piece)).toEqual([{ n: 1, of: 2 }, { n: 2, of: 2 }, undefined]);
    });

    it('puts a split part together and divides it anew, the first pieces the larger ones', () => {
        expect(told(song(6), 2)).toEqual(['Strophe (1/3): a0 a1', 'Strophe (2/3): a2 a3', 'Strophe (3/3): a4 a5', 'Bridge: b0 b1']);
        expect(told(song(5), 2)).toEqual(['Strophe (1/3): a0 a1', 'Strophe (2/3): a2 a3', 'Strophe (3/3): a4', 'Bridge: b0 b1']);
        expect(told(song(3), 1)).toEqual(['Strophe (1/3): a0', 'Strophe (2/3): a1', 'Strophe (3/3): a2', 'Bridge (1/2): b0', 'Bridge (2/2): b1']);
        expect(told(song(6), 8)).toEqual(['Strophe: a0 a1 a2 a3 a4 a5', 'Bridge: b0 b1']);
        expect(piecesOf(song(6), 2).map((p) => p.from)).toEqual([{ section: 0, line: 0 }, { section: 0, line: 2 }, { section: 1, line: 1 }, { section: 2, line: 0 }]);
    });

    it('keeps "2×" behind the count, `extra`, a part without heading and an older sheet without `piece`', () => {
        const flowed = applyFlow(readChordPro('{c: Verse}\na\nb\n\n{c: Bridge}\nc\nd'), [{ heading: 'Bridge' }, { heading: 'Bridge' }, { heading: 'Bridge' }]);
        expect(piecesOf(flowed, 1).map((p) => [p.label, !!p.extra])).toEqual([['Bridge (1/2) 3×', false], ['Bridge (2/2) 3×', false], ['Strophe (1/2)', true], ['Strophe (2/2)', true]]);
        const long = applyFlow(readChordPro('{c: Bridge}\na\nb\nc\nd\ne\nf'), [{ heading: 'Bridge' }, { heading: 'Bridge' }]);
        expect(piecesOf(long, 3).map((p) => p.label)).toEqual(['Bridge (1/2) 2×', 'Bridge (2/2) 2×']);
        expect(piecesOf(readChordPro('a\nb'), 1).map((p) => p.label)).toEqual(['', '']);
        const old: SongSheet = { sections: [{ label: 'Refrain', lines: [{ chords: [], text: 'x' }, { chords: [], text: 'y' }] }] };
        expect(told(old, 1)).toEqual(['Refrain (1/2): x', 'Refrain (2/2): y']);
        expect(piecesOf(null, 2)).toEqual([]);
    });

    it('finds the piece a place lies in, forth and back for every number of lines', () => {
        const sheet = song(11);
        for (let lines = 1; lines <= 8; lines++) {
            const pieces = piecesOf(sheet, lines);
            expect(pieces.every((p) => p.lines.length <= Math.max(lines, 1))).toBe(true);
            pieces.forEach((piece, i) => expect(pieceIndex(pieces, piece.from)).toBe(i));
        }
        // A place between two steps belongs to the one before it.
        expect(pieceIndex(piecesOf(sheet, 8), { section: 1, line: 1 })).toBe(0);
        expect(pieceIndex([], { section: 3 })).toBe(0);
    });
});

describe('shownLines (Plan.md 159)', () => {
    it('never shows fewer lines than the phone steps by', () => {
        expect(shownLines(undefined, null, true)).toBe(4);
        expect(shownLines(2, null, true)).toBe(2);
        expect(shownLines(2, { lines: 2 }, true)).toBe(2);
        expect(shownLines(2, {}, true)).toBe(4);
        expect(shownLines(2, { lines: 3 }, true)).toBe(3);
        expect(shownLines(6, { lines: 2 }, true)).toBe(6);
    });

    it('shows four at least where the phone does not learn the number', () => {
        expect(shownLines(1, null, false)).toBe(4);
        expect(shownLines(2, { lines: 2 }, false)).toBe(4);
        expect(shownLines(6, null, false)).toBe(6);
    });
});

describe('shownPieces (Plan.md 159)', () => {
    it('shows every line of every step of the phone, whatever both are set to', () => {
        for (let total = 1; total <= 17; total++) {
            const sheet = readChordPro(`{comment: Verse 1}\n${Array.from({ length: total }, (_, i) => `Zeile ${i + 1}`).join('\n')}`);
            for (let stepped = 1; stepped <= 8; stepped++)
                for (let own = stepped; own <= 8; own++) {
                    const shown = shownPieces(sheet, own, stepped);
                    for (const step of piecesOf(sheet, stepped)) {
                        const texts = shown[pieceIndex(shown, step.from)]!.lines.map((line) => line.text);
                        expect(texts, `${total} Zeilen, Handy ${stepped}, Bildschirm ${own}`).toEqual(expect.arrayContaining(step.lines.map((line) => line.text)));
                    }
                }
        }
    });

    it('keeps its own steps where those of the phone fit into them, and without a choice', () => {
        const sheet = readChordPro(`{comment: Verse 1}\n${Array.from({ length: 8 }, (_, i) => `Zeile ${i + 1}`).join('\n')}`);
        expect(shownPieces(sheet, 4, 2)).toHaveLength(2);
        expect(shownPieces(sheet, 4, 3)).toHaveLength(3);
        expect(shownPieces(sheet, 6, null)).toHaveLength(2);
    });
});

describe('rehearsalPick – line and lines of the choice (Plan.md 159)', () => {
    const NOW = Date.parse('2026-11-13T19:00:00Z');
    const item: LiveItem = { title: 'Lied', duration: 0, song: true, beforeEvent: false, sheet: { sections: [{ label: 'Strophe', lines: [] }, { label: 'Refrain', lines: [] }] } };
    const doc = (section: number) => ({ kind: 'rehearsal' as const, songId: 7, arrangementId: 70, section, line: 2, lines: 2, at: new Date(NOW).toISOString() });

    it('hands them on, and drops the line of a part that is not there', () => {
        expect(rehearsalPick({ doc: doc(1), item }, NOW)).toMatchObject({ section: 1, line: 2, lines: 2 });
        expect(rehearsalPick({ doc: doc(9), item }, NOW)!.line).toBeUndefined();
        expect(rehearsalPick({ doc: doc(9), item }, NOW)).toMatchObject({ section: 1, lines: 2 });
    });
});

describe('the buttons and the text to read along (Plan.md 159)', () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ chords: [], text: `${i}` }));
    const sheet: SongSheet = { sections: [{ label: 'Strophe 1', lines: rows(4) }, { label: 'Refrain 2×', lines: rows(3) }, { label: '', lines: rows(4) }, { label: 'Bridge', lines: rows(2), extra: true }] };

    it('grouped, one button stands for all steps of a part; one without a name keeps its steps', () => {
        expect(partTiles(piecesOf(sheet, 2), true)).toEqual([
            { label: 'Strophe 1', first: 0, last: 1 },
            { label: 'Refrain 2×', first: 2, last: 3 },
            { label: '', first: 4, last: 4 },
            { label: '', first: 5, last: 5 },
            { label: 'Bridge', first: 6, last: 6, extra: true },
        ]);
        expect(partTiles(piecesOf(sheet, 2), false)).toHaveLength(7);
    });

    it('the text stays in the parts of the sheet, and follows a screen that shows more', () => {
        const long: SongSheet = { sections: readTxt('T\n\nVerse 1\n1\n2\n3\n4\n5\n6').sections };
        expect(readingParts(long, 2).map((p) => p.label)).toEqual(['Strophe 1 (1/2)', 'Strophe 1 (2/2)']);
        expect(readingParts(long, 8).map((p) => p.label)).toEqual(['Strophe 1']);
    });
});
