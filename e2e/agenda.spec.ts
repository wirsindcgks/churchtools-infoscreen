import { type Locator, type Page } from '@playwright/test';
import { expect, test } from './church-test';
import { addBlock, choose, expectSlides, openSection } from './helpers';

// The block "Ablauf" (Plan.md 118, Stück 1): in the designer it reads the live agenda with the designer's rights and falls back
// to an example where there is none – the example is the test of G81: "Begrüßung" running, "Predigt" next.

test.use({ viewport: { width: 1440, height: 900 } });

/** No service in the calendar: the blocks then show their built-in example. */
async function withoutServices(page: Page): Promise<void> {
    await page.route('**/api/events**', (route) => route.fulfill({ json: { data: [] } }));
}

test('the agenda block shows the current and the next point, and its inspector keeps its sections in order', async ({ page }) => {
    await withoutServices(page);
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'agenda');
    const block = page.locator('.editor-stage .block--agenda');
    await expect(block.getByTestId('agenda-now')).toHaveText('Begrüßung');
    await expect(block.getByTestId('agenda-next')).toHaveText('Predigt');
    await expect(block.getByTestId('agenda-now-label')).toHaveText('Jetzt');
    await expect(block.getByTestId('agenda-circle')).toBeVisible();
    await expect(block.getByTestId('agenda-delay')).toBeVisible();

    // Calendars, then "Darstellung", then "Schrift" (AGENTS.md, Ordnung im Inspektor); nothing is open at the start.
    const ids = await page.locator('[data-testid^="section-"]:not([data-testid$="-toggle"]):not([data-testid$="-help"])').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));
    const order = ['section-calendars', 'section-appearance', 'section-font'];
    expect(ids.filter((id) => order.includes(id!))).toEqual(order);
    await expect(page.getByTestId('section-appearance')).not.toHaveAttribute('open', '');

    await openSection(page, 'appearance');
    const inspector = page.getByTestId('block-inspector');
    await inspector.getByTestId('agenda-show-countdown').uncheck();
    await expect(block.getByTestId('agenda-circle')).toHaveCount(0);
    await expect(block.getByTestId('agenda-delay')).toBeVisible();
    await inspector.getByTestId('agenda-show-delay').uncheck();
    await expect(block.getByTestId('agenda-delay')).toHaveCount(0);
    await expect(block.getByTestId('agenda-now')).toHaveText('Begrüßung');
    await page.screenshot({ path: 'test-results/editor-agenda.png' });
});

test('the own look of the agenda block shows cards, with tile, service, people and "Dann" to choose', async ({ page }) => {
    // An event of today with an agenda on the instance takes the place of the example this test looks at.
    await page.route(/\/api\/events\?/, (route) => route.fulfill({ json: { data: [] } }));
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'agenda');
    const block = page.locator('.editor-stage .block--agenda');
    await openSection(page, 'appearance');
    const inspector = page.getByTestId('block-inspector');
    await expect(inspector.getByTestId('agenda-tile-kind')).toHaveCount(0);
    await choose(inspector, 'agenda-layout', 'card');

    await expect(block.getByTestId('agenda-card')).toBeVisible();
    await expect(block.getByTestId('agenda-now')).toHaveText('Begrüßung');
    await expect(block.getByTestId('agenda-service')).toHaveText('Leitung');
    await expect(block.getByTestId('agenda-tile')).toBeVisible();
    await expect(block.getByTestId('agenda-countdown')).toBeVisible();
    await expect(block.getByTestId('agenda-signal')).toHaveAttribute('data-state', 'ok');

    await choose(inspector, 'agenda-countdown-style', 'ring');
    await expect(block.getByTestId('agenda-ring')).toBeVisible();

    await choose(inspector, 'agenda-tile-kind', 'position');
    await expect(block.getByTestId('agenda-tile')).toContainText('von');

    await expect(block.getByTestId('agenda-responsible')).toHaveCount(0);
    await inspector.getByTestId('agenda-show-responsible').check();
    await expect(block.getByTestId('agenda-responsible')).toContainText('Anna Beispiel');
    await inspector.getByTestId('agenda-show-note').check();
    await expect(inspector.getByTestId('agenda-show-song')).toBeChecked();
    await block.screenshot({ path: 'test-results/editor-agenda-card.png' });

    await expect(block.getByTestId('agenda-next-card')).toBeVisible();
    await inspector.getByTestId('agenda-show-next').uncheck();
    await expect(block.getByTestId('agenda-next-card')).toHaveCount(0);
});

test('the own look of the agenda block lets the service groups be chosen (Plan.md 119)', async ({ page }) => {
    await withoutServices(page);
    await page.route('**/api/services', (route) => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/servicegroups', (route) =>
        route.fulfill({ json: { data: [{ id: 1, name: 'Programm', viewAll: true }, { id: 2, name: 'Technik', viewAll: true }, { id: 3, name: 'Musik', viewAll: true }] } }),
    );
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'agenda');
    // Only in the own look; after the calendars, before "Darstellung" (AGENTS.md, Ordnung im Inspektor).
    await expect(page.getByTestId('section-agenda-service-groups')).toHaveCount(0);
    await openSection(page, 'appearance');
    const inspector = page.getByTestId('block-inspector');
    await choose(inspector, 'agenda-layout', 'card');
    const ids = await page.locator('[data-testid^="section-"]:not([data-testid$="-toggle"]):not([data-testid$="-help"])').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));
    const order = ['section-calendars', 'section-agenda-service-groups', 'section-appearance', 'section-font'];
    expect(ids.filter((id) => order.includes(id!))).toEqual(order);

    await expect(page.getByTestId('section-agenda-service-groups')).toContainText('Keine');
    await openSection(page, 'agenda-service-groups');
    await inspector.getByTestId('agenda-service-group-2').check();
    // Clicked in reverse, saved and shown in the order of the list; the preview gives each group an example note.
    await inspector.getByTestId('agenda-service-group-2').uncheck();
    await inspector.getByTestId('agenda-service-group-3').check();
    await inspector.getByTestId('agenda-service-group-1').check();
    await page.getByTestId('section-agenda-service-groups-toggle').click();
    await expect(page.getByTestId('section-agenda-service-groups')).toContainText('Programm, Musik');
    const notes = page.locator('.editor-stage .block--agenda').getByTestId('agenda-group-note');
    await expect(notes).toHaveCount(2);
    await expect(notes.first()).toContainText('Programm: Mikro 2');
    await expect(notes.last()).toContainText('Musik: Nach dem Lied');
});

test('without the list of service groups the menu says so instead of standing empty (Plan.md 119)', async ({ page }) => {
    await page.route('**/api/servicegroups', (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'agenda');
    await openSection(page, 'appearance');
    await choose(page.getByTestId('block-inspector'), 'agenda-layout', 'card');
    await openSection(page, 'agenda-service-groups');
    await expect(page.getByTestId('agenda-service-groups-missing')).toBeVisible();
});

test('the block "Liedblatt" shows the next song of the example with chords, and the chords can be switched off (Plan.md 121 B)', async ({ page }) => {
    await withoutServices(page);
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'songsheet');
    const block = page.locator('.editor-stage .block--songsheet');
    // "Als Nächstes" from the example agenda, or – while it waits, or a real agenda has no song now – the designer's example (user, 2026-11-13).
    await expect(block.locator('.head .next')).toHaveText(/^(Als Nächstes|Beispiel)$/);
    await expect(block.getByTestId('songsheet-title')).toHaveText('Segenslied');
    await expect(block.getByTestId('songsheet-text')).toContainText('Gott segne');
    await expect(block.getByTestId('songsheet-chord').first()).toBeVisible();
    await expect(block.getByTestId('songsheet-footer')).toContainText('CCLI');

    // Calendars, then "Darstellung", then "Schrift"; nothing is open at the start.
    const ids = await page.locator('[data-testid^="section-"]:not([data-testid$="-toggle"]):not([data-testid$="-help"])').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));
    const order = ['section-calendars', 'section-appearance', 'section-font'];
    expect(ids.filter((id) => order.includes(id!))).toEqual(order);

    await openSection(page, 'appearance');
    await page.getByTestId('block-inspector').getByTestId('songsheet-show-chords').uncheck();
    await expect(block.getByTestId('songsheet-chord')).toHaveCount(0);
    await expect(block.getByTestId('songsheet-text')).toContainText('Gott segne dich auf allen Wegen');
    await block.screenshot({ path: 'test-results/editor-songsheet.png' });
    // A large font is for the text, not for the head: the title stands at half the size of the lines of the song (user, 2026-11-13).
    await openSection(page, 'font');
    await page.getByTestId('font-size').locator('input').or(page.getByTestId('font-size')).fill('150');
    const size = (locator: Locator) => locator.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await expect.poll(async () => (await size(block.getByTestId('songsheet-title'))) <= (await size(block.locator('.columns .line').first())) * 0.5 + 0.5).toBe(true);
    await block.screenshot({ path: 'test-results/editor-songsheet-large.png' });
    // A still larger font leaves the text where the block holds it: no jump to the floor of the search (user, 2026-11-13: 180 to 190 px).
    const text = () => size(block.locator('.columns .line').first());
    const at150 = await text();
    for (const px of ['230', '300']) {
        await page.getByTestId('font-size').locator('input').or(page.getByTestId('font-size')).fill(px);
        await expect.poll(async () => Math.abs((await text()) - at150)).toBeLessThan(3);
    }
});

test('the font size of the block "Liedblatt" counts as set once it is fixed (Plan.md 153)', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'songsheet');
    const inspector = page.getByTestId('block-inspector');
    const line = page.locator('.editor-stage .block--songsheet .columns .line').first();
    const size = () => line.evaluate((el) => Math.round(parseFloat(getComputedStyle(el).fontSize)));
    await openSection(page, 'font');
    const field = inspector.getByTestId('font-size').locator('input').or(inspector.getByTestId('font-size'));
    // Automatic: the text grows beyond the small size set here.
    await field.fill('30');
    await expect.poll(size).toBeGreaterThan(33);
    await choose(inspector, 'songsheet-sizing', 'fixed');
    await expect.poll(size).toBe(30);
    await field.fill('36');
    await expect.poll(size).toBe(36);
    await choose(inspector, 'songsheet-sizing', 'auto');
    await expect.poll(size).toBeGreaterThan(39);
});

test('the block "Liedblatt" shows as many lines as set, with larger text (Plan.md 159)', async ({ page }) => {
    await withoutServices(page);
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'songsheet');
    const block = page.locator('.editor-stage .block--songsheet');
    const inspector = page.getByTestId('block-inspector');
    const size = () => block.locator('.columns .line').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await expect(block.getByTestId('songsheet-label')).toHaveText('Strophe 1');
    // The size is searched after the render: wait until it stands.
    await page.waitForTimeout(500);
    const before = await size();

    await openSection(page, 'appearance');
    await expect(inspector.getByTestId('songsheet-lines-hint')).toHaveCount(0);
    await inspector.getByTestId('songsheet-lines').fill('1');
    await expect(block.getByTestId('songsheet-label')).toHaveText('Strophe 1 (1/2)');
    await expect(block.locator('.columns .line')).toHaveCount(1);
    await expect.poll(size).toBeGreaterThan(before);
    await expect(inspector.getByTestId('songsheet-lines-hint')).toBeVisible();
    // The hint belongs to the inspector, not into the short bar above the block.
    await expect(page.getByTestId('songsheet-lines-hint')).toHaveCount(1);
    await block.screenshot({ path: 'test-results/editor-songsheet-lines.png' });
});

test('the block "Liedblatt" switches its source to "Probe": no calendar, the example marked, "Probe" in the list (Plan.md 121, "Proben")', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('add-slide').click();

    await addBlock(page, 'songsheet');
    const block = page.locator('.editor-stage .block--songsheet');
    const inspector = page.getByTestId('block-inspector');
    await expect(inspector.getByTestId('section-calendars')).toBeVisible();

    await choose(inspector, 'songsheet-source', 'rehearsal');
    await expect(inspector.getByTestId('section-calendars')).toHaveCount(0);
    await expect(inspector.getByTestId('songsheet-rehearsal-info')).toBeVisible();
    await expect(block.getByTestId('songsheet-example')).toHaveText('Beispiel · Probe');
    await expect(block.getByTestId('songsheet-title')).toHaveText('Segenslied');
    await openSection(page, 'appearance');
    await expect(inspector.getByTestId('songsheet-lead')).toHaveCount(0);
    await expect(inspector.getByTestId('songsheet-page-by-time')).toHaveCount(0);

    // Nothing chosen: the list of the slide names the source instead of a calendar.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('slide-blocks').locator('.layer-sub').first()).toHaveText('Probe');
    await page.getByTestId('frame-songsheet').click();

    await choose(inspector, 'songsheet-source', 'agenda');
    await expect(inspector.getByTestId('section-calendars')).toBeVisible();
    await expect(block.locator('.head .next')).toHaveText(/^(Als Nächstes|Beispiel)$/);
});

test('in the narrow quarter beside the song sheet the agenda stacks its parts and keeps the titles whole (user, 2026-11-13)', async ({ page }) => {
    await page.goto('playlists');
    await page.getByTestId('playlist-card').first().getByTestId('open-playlist').click();
    await expectSlides(page);
    await page.getByTestId('add-slide').click();
    await openSection(page, 'layout');
    await page.getByTestId('layout-split').locator('input[value="narrow-wide:quarter"]').check({ force: true });
    const add = (id: string) => page.locator(`[data-testid="layout-region"][data-region="${id}"]`).getByTestId('layout-region-add');
    await add('b').click();
    await page.getByTestId('sheet-add-songsheet').click();
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });
    await openSection(page, 'layout');
    await add('a').click();
    await page.getByTestId('sheet-add-agenda').click();

    const stage = page.locator('.editor-stage');
    const block = stage.locator('.block--agenda');
    /** No title runs out of its box: a cut word ("Be…") is wider than the room it has. */
    const whole = (testid: string) => block.getByTestId(testid).evaluate((el) => el.scrollWidth <= el.clientWidth + 1);

    await expect(block.locator('.agenda--tall')).toBeVisible();
    await expect(block.getByTestId('agenda-circle')).toBeVisible();
    expect(await whole('agenda-now')).toBe(true);
    expect(await whole('agenda-next')).toBe(true);
    await stage.screenshot({ path: 'test-results/editor-agenda-quarter.png' });

    await openSection(page, 'appearance');
    await choose(page.getByTestId('block-inspector'), 'agenda-layout', 'card');
    await expect(block.locator('.agenda-card--tall')).toBeVisible();
    expect(await whole('agenda-now')).toBe(true);
    expect(await whole('agenda-next')).toBe(true);
    // The countdown stands below the title, not beside it.
    const title = await block.getByTestId('agenda-now').boundingBox();
    const countdown = await block.getByTestId('agenda-countdown').boundingBox();
    expect(countdown!.y).toBeGreaterThan(title!.y + title!.height);
    await stage.screenshot({ path: 'test-results/editor-agenda-quarter-card.png' });
});
