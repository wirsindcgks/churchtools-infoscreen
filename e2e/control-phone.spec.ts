import { type Page } from '@playwright/test';
import { expect, test } from './church-test';

// The phone page "Steuerung" while a rehearsal runs (Plan.md 135, second test with the phone, user, 2026-11-27): the song gets the space –
// all its parts stand in the card without rolling, the bar below is whole, the page does not scroll. Measured on the sizes of the phones.
// Nothing is read from or written to the instance for this: the store is the demo store of the browser (seeded below), the song and its
// sheet are answered by `page.route`.

const NAMES = ['Intro', 'Strophe 1', 'Refrain', 'Strophe 2', 'Bridge', 'Strophe 3', 'Zwischenspiel', 'Schluss'];

const chordPro = (parts: number) =>
    `{title: Halleluja}\n{key: C}\n${NAMES.slice(0, parts)
        .map((name) => `{comment: ${name}}\n[C]Halle[G]luja`)
        .join('\n')}`;

/** The demo store with a released monitor, a running rehearsal at it and the song of the rehearsal chosen at `section`. */
async function seedRehearsal(page: Page, section: number): Promise<void> {
    await page.goto('./'); // seeds the demo store
    await page.evaluate((chosen) => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key)!) as { nextId: number; categories: { id: number; shorty: string; name: string }[]; values: [number, { id: number; value: string }[]][] };
        const list = (shorty: string, name: string): { id: number; value: string }[] => {
            let category = state.categories.find((c) => c.shorty === shorty);
            if (!category) state.categories.push((category = { id: state.nextId++, shorty, name }));
            let entry = state.values.find(([id]) => id === category!.id);
            if (!entry) state.values.push((entry = [category.id, []]));
            return entry[1];
        };
        const now = new Date().toISOString();
        const until = new Date(Date.now() + 3600_000).toISOString();
        const add = (target: { id: number; value: string }[], doc: unknown) => target.push({ id: state.nextId++, value: JSON.stringify(doc) });
        const control = list('steuerung', 'Steuerung');
        add(control, { kind: 'rehearsalCatalog', screens: [{ id: 's1', name: 'Confidence' }, { id: 's2', name: 'Foyer' }], playlists: [{ id: 'p1', name: 'Probenblatt' }], clickScreens: [], at: now });
        add(control, { kind: 'rehearsal', songId: 9, arrangementId: 4, section: chosen, at: now, by: 'Anna Beispiel' });
        add(list('status', 'Status'), { kind: 'position', screenId: 's1', playlistId: 'p1', playlistName: 'Probenblatt', advance: 'time', rehearsal: { until, by: 'Anna Beispiel' }, songsheet: { source: 'rehearsal' }, seq: 0, at: now });
        localStorage.setItem(key, JSON.stringify(state));
    }, section);
}

async function answerSong(page: Page, parts: number, title = 'Halleluja'): Promise<void> {
    await page.route('**/api/songs/9**', (route) =>
        route.fulfill({ json: { data: { id: 9, name: title, arrangements: [{ id: 4, name: 'Standard', isDefault: true, key: 'C', files: [{ name: 'halleluja.chordpro', fileUrl: 'http://localhost/files/halleluja.chordpro' }] }] } } }),
    );
    await page.route('**/files/halleluja.chordpro', (route) => route.fulfill({ contentType: 'text/plain', body: chordPro(parts) }));
}

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

for (const [name, viewport] of [
    ['phone', { width: 390, height: 844 }],
    ['small phone', { width: 375, height: 667 }],
] as const) {
    for (const parts of [4, 8]) {
        test.describe(`the rehearsal on a ${name}, ${parts} parts`, () => {
            test.use({ viewport });

            test('shows all parts without rolling, and the bar whole', async ({ page }) => {
                await answerSong(page, parts);
                await seedRehearsal(page, 0);
                await page.goto('steuerung');
                await expect(page.getByTestId('monitor-chip')).toHaveText('Probe');
                await expect(page.locator('[data-testid="rehearsal-song"] .part')).toHaveCount(parts);
                await expect(page.getByTestId('step-forward')).toBeVisible();

                const view = page.viewportSize()!;
                expect(await page.evaluate(() => document.scrollingElement!.scrollHeight <= window.innerHeight)).toBe(true);
                // Nothing rolls: neither the middle nor the grid of the parts.
                const rolls = await page.evaluate(() => {
                    const over = (el: Element | null) => (el ? el.scrollHeight - el.clientHeight : 0);
                    return { middle: over(document.querySelector('[data-testid="control-middle"]')), parts: over(document.querySelector('.song-parts')) };
                });
                expect(rolls.middle).toBeLessThanOrEqual(1);
                expect(rolls.parts).toBeLessThanOrEqual(1);

                // Every part button lies whole inside the card of the song.
                const card = await box(page, '[data-testid="rehearsal-song"] .song-card');
                const buttons = await page.locator('[data-testid="rehearsal-song"] .part').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number }));
                for (const b of buttons) {
                    expect(b.x).toBeGreaterThanOrEqual(card.x);
                    expect(b.x + b.width).toBeLessThanOrEqual(card.x + card.width);
                    expect(b.y).toBeGreaterThanOrEqual(card.y);
                    expect(b.y + b.height).toBeLessThanOrEqual(card.y + card.height);
                }

                // One tile is the running part, the tiles are 68 px (Plan.md 137 B, 159).
                await expect(page.locator('[data-testid="rehearsal-song"] .part[aria-current="true"]')).toHaveCount(1);
                const tile = await box(page, '[data-testid="rehearsal-song"] .part');
                expect(Math.round(tile.height)).toBe(68);

                // The bar lies whole in the window, "Zurück" and "Vor" in it.
                const bar = await box(page, '[data-testid="control-bar"]');
                expect(bar.y + bar.height).toBeLessThanOrEqual(view.height);
                for (const id of ['step-back', 'step-forward']) {
                    const b = await box(page, `[data-testid="${id}"]`);
                    expect(b.y).toBeGreaterThanOrEqual(bar.y);
                    expect(b.y + b.height).toBeLessThanOrEqual(bar.y + bar.height);
                    expect(b.x + b.width).toBeLessThanOrEqual(view.width);
                }

                // The band is one line (Plan.md 137 A): word and details in one row, the whole band inside the window and the head.
                const monitor = await box(page, '[data-testid="monitor-band"]');
                const head = await box(page, '[data-testid="control-head"]');
                const nameBox = await box(page, '[data-testid="monitor-name"]');
                const chipBox = await box(page, '[data-testid="monitor-chip"]');
                expect(monitor.height).toBeLessThanOrEqual(48);
                expect(chipBox.y).toBeGreaterThanOrEqual(monitor.y);
                expect(chipBox.y + chipBox.height).toBeLessThanOrEqual(monitor.y + monitor.height);
                expect(chipBox.x + chipBox.width).toBeLessThanOrEqual(monitor.x + monitor.width);
                expect(monitor.x).toBeGreaterThanOrEqual(0);
                expect(monitor.x + monitor.width).toBeLessThanOrEqual(view.width);
                expect(nameBox.x + nameBox.width).toBeLessThanOrEqual(head.x + head.width);
                // One line of the song head: the key stands behind the title, "Lied wechseln" is 44 px high and inside the window.
                const other = await box(page, '[data-testid="rehearsal-other"]');
                expect(Math.round(other.height)).toBe(44);
                expect(other.x + other.width).toBeLessThanOrEqual(view.width);
                const last = buttons[buttons.length - 1]!;
                test.info().annotations.push({
                    type: 'measured',
                    description: `${name}: band ${Math.round(monitor.height)} px, song card ${Math.round(card.height)} px, last part ends ${Math.round(card.y + card.height - last.y - last.height)} px above the card edge, bar ${Math.round(bar.height)} px`,
                });
                console.log(test.info().annotations.at(-1)!.description);
            });
        });
    }
}

test.describe('a button that is greyed out', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('is grey, also "Vor" at the last part – not the light face of the main button', async ({ page }) => {
        await answerSong(page, 4);
        await seedRehearsal(page, 3);
        await page.goto('steuerung');
        await expect(page.getByTestId('step-forward')).toBeDisabled();
        const colours = async (id: string) => page.getByTestId(id).evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, opacity: getComputedStyle(el).opacity }));
        const forward = await colours('step-forward');
        const back = await colours('step-back');
        // "Zurück" is enabled here: the grey of "Vor" is the one of the other buttons.
        await expect(page.getByTestId('step-back')).toBeEnabled();
        expect(forward.background).toBe(back.background);
        expect(forward.opacity).toBe('1');
        // Not the light face of "Vor" (Plan.md 137 C).
        expect(forward.background).not.toBe('rgb(241, 242, 244)');
        // The hint at the last part: "Letzter Teil" stands in the card, not beside it.
        await expect(page.locator('[data-testid="rehearsal-song"] [data-testid="rehearsal-end-note"]')).toBeVisible();
    });
});

// The search hangs from the top (user, 2026-12-30): on the iPhone the sheet from below lay behind the keyboard. No browser here has a
// keyboard, so what counts is where the field stands – in the upper third, which no keyboard reaches.
test.describe('the search of a song', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('stands at the top with its field and "Abbrechen", and a long list rolls inside the window', async ({ page }) => {
        await answerSong(page, 4);
        await page.route('**/api/songs?**', (route) => route.fulfill({ json: { data: Array.from({ length: 30 }, (_, i) => ({ id: 100 + i, name: `Lied ${i + 1}`, arrangements: [] })), meta: { pagination: { total: 30, limit: 30, current: 1, lastPage: 1 } } } }));
        await seedRehearsal(page, 0);
        await page.goto('steuerung');
        await page.getByTestId('rehearsal-other').click();
        await expect(page.getByTestId('rehearsal-search')).toBeFocused();
        for (const id of ['rehearsal-search', 'control-sheet-cancel']) {
            const b = await box(page, `[data-testid="${id}"]`);
            expect(b.y).toBeGreaterThanOrEqual(0);
            expect(b.y + b.height).toBeLessThanOrEqual(667 / 3);
        }
        await page.getByTestId('rehearsal-search').fill('Lied');
        await expect(page.locator('[data-testid="rehearsal-results"] li')).toHaveCount(30);
        const sheet = await box(page, '[data-testid="control-sheet"]');
        expect(sheet.y + sheet.height).toBeLessThanOrEqual(667);
        await page.locator('[data-testid="rehearsal-results"] li').last().scrollIntoViewIfNeeded();
        expect((await box(page, '[data-testid="rehearsal-search"]')).y).toBeGreaterThanOrEqual(0);
        await page.getByTestId('control-sheet-cancel').click();
        await expect(page.getByTestId('control-sheet')).toHaveCount(0);
    });
});

// A long word in the title does not break beside the buttons (user, 2027-01-01: "Zufluchtsor/t"); where it does not fit, they go below it.
test.describe('the title of the song on a small phone', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    for (const [title, below] of [
        ['Zufluchtsort', false],
        ['Barmherzigkeitsgeschichte', true],
    ] as const) {
        test(`"${title}" stays in one line, steering and reading`, async ({ page }) => {
            await answerSong(page, 4, title);
            await seedRehearsal(page, 0);
            await page.goto('steuerung');
            for (const button of ['rehearsal-other', 'reader-smaller']) {
                await expect(page.getByTestId('song-title')).toHaveText(title);
                const name = await box(page, '[data-testid="song-title"]');
                const beside = await box(page, `[data-testid="${button}"]`);
                expect(name.height).toBeLessThan(36);
                if (below) expect(beside.y).toBeGreaterThanOrEqual(name.y + name.height);
                else expect(beside.y).toBeLessThan(name.y + name.height);
                expect(beside.x + beside.width).toBeLessThanOrEqual(375);
                if (button === 'rehearsal-other') {
                    await page.getByTestId('control-read').click();
                    await expect(page.getByTestId('reader-smaller')).toBeVisible();
                }
            }
        });
    }
});

// The reading mode (Plan.md 138): the sheet with chords instead of the tiles and the bar; the page itself does not scroll.
for (const [name, viewport] of [
    ['small phone', { width: 375, height: 667 }],
    ['iPad portrait', { width: 768, height: 1024 }],
] as const) {
    test.describe(`reading mode on a ${name}`, () => {
        test.use({ viewport });

        test('reading mode shows the sheet with chords, no bar buttons, and the page does not scroll', async ({ page }) => {
            await answerSong(page, 4);
            await seedRehearsal(page, 1);
            await page.goto('steuerung');
            await expect(page.locator('[data-testid="rehearsal-song"] .song-parts .part')).toHaveCount(4);
            await page.getByTestId('control-read').click();
            await expect(page.getByTestId('control-read')).toHaveAttribute('aria-pressed', 'true');
            await expect(page.getByTestId('reader-part')).toHaveCount(4);
            await expect(page.getByTestId('reader-chord').first()).toBeVisible();
            await expect(page.getByTestId('step-forward')).toHaveCount(0);
            await expect(page.getByTestId('step-back')).toHaveCount(0);
            await expect(page.getByTestId('monitor-change')).toHaveCount(0);
            const fits = () => page.evaluate(() => document.scrollingElement!.scrollHeight <= window.innerHeight);
            expect(await fits()).toBe(true);
            await page.getByTestId('reader-larger').click();
            expect(await fits()).toBe(true);
            await expect(page.getByTestId('reader-part').nth(1)).toHaveAttribute('aria-current', 'true');
            // Up to the largest step nothing pushes the page or the sheet sideways (user, 2026-11-27).
            while (!(await page.getByTestId('reader-larger').isDisabled())) await page.getByTestId('reader-larger').click();
            const sideways = await page.evaluate(() => {
                const el = document.querySelector('[data-testid="reader-scroller"]')!;
                return { page: document.scrollingElement!.scrollWidth - window.innerWidth, sheet: el.scrollWidth - el.clientWidth };
            });
            expect(sideways).toEqual({ page: 0, sheet: 0 });
            // Light reading (Plan.md 139 C): the page turns white, the title stays whole beside the size buttons.
            await page.getByTestId('reader-light').click();
            const ground = await page.getByTestId('control-page').evaluate((el) => getComputedStyle(el).backgroundColor);
            expect(ground).toBe('rgb(255, 255, 255)');
            await page.getByTestId('control-read').click();
            await expect(page.getByTestId('control-page')).not.toHaveClass(/light/);
            await page.evaluate(() => localStorage.removeItem('infoscreen-designer.control-reading-light'));
        });
    });
}

// Tablet and computer (Plan.md 148; user, 2026-12-23): the text of the song stands after "Jetzt" and before the parts – upright one below the
// other, across side by side. A phone, also on its side, keeps the parts alone.
for (const [name, viewport, layout] of [
    ['iPad portrait', { width: 768, height: 1024 }, 'below'],
    ['iPad landscape', { width: 1024, height: 768 }, 'beside'],
    ['computer', { width: 1440, height: 900 }, 'beside'],
    ['phone on its side', { width: 844, height: 390 }, null],
] as const) {
    test.describe(`the text of the song on a ${name}`, () => {
        test.use({ viewport });

        test(layout ? `stands between the title and the parts (${layout}), over nothing else, and follows the part` : 'is not there', async ({ page }) => {
            await answerSong(page, 8);
            await seedRehearsal(page, 0);
            await page.goto('steuerung');
            await expect(page.locator('[data-testid="rehearsal-song"] .part[type="button"]')).toHaveCount(8);
            if (!layout) {
                await expect(page.getByTestId('control-reader')).toHaveCount(0);
                return;
            }
            await expect(page.getByTestId('reader-chord').first()).toBeVisible();
            await expect(page.getByTestId('song-title')).toHaveCount(1);
            const title = await box(page, '[data-testid="song-title"]');
            const text = await box(page, '[data-testid="reader-scroller"]');
            const parts = await box(page, '.song-parts');
            const bar = await box(page, '[data-testid="control-bar"]');
            expect(text.y).toBeGreaterThanOrEqual(title.y + title.height);
            if (layout === 'below') expect(text.y + text.height).toBeLessThanOrEqual(parts.y);
            else expect(text.x + text.width).toBeLessThanOrEqual(parts.x);
            expect(text.height).toBeGreaterThan(150);
            for (const b of [text, parts]) {
                expect(b.y + b.height).toBeLessThanOrEqual(bar.y + 1);
                expect(b.x + b.width).toBeLessThanOrEqual(viewport.width);
            }
            const over = await page.evaluate(() => {
                const sheet = document.querySelector('[data-testid="reader-scroller"]')!;
                const tiles = document.querySelector('.song-parts')!;
                return { page: document.scrollingElement!.scrollHeight - window.innerHeight, sheet: sheet.scrollWidth - sheet.clientWidth, tiles: tiles.scrollHeight - tiles.clientHeight };
            });
            expect(over.page).toBeLessThanOrEqual(0);
            expect(over.sheet).toBe(0);
            // All eight parts are in sight without rolling.
            expect(over.tiles).toBeLessThanOrEqual(1);
            await page.getByTestId('step-forward').click();
            await expect(page.getByTestId('reader-part').nth(1)).toHaveAttribute('aria-current', 'true');
        });
    });
}
