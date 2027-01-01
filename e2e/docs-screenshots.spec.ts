/**
 * The pictures of the documentation (docs/bilder), for people new to the
 * designer: `npm run docs:screenshots`. Everything ChurchTools would answer is
 * made up (`fake-church.ts`) – a "Gemeinde am Markt" with its calendars, appointments,
 * logo and pictures – so that no name, appointment or picture of a real
 * instance ends up in the repository. Every write is answered here too and
 * never reaches the instance. Skipped in the normal test run.
 */
import { readFileSync } from 'node:fs';
import { type Page } from '@playwright/test';
import { expect, test } from './church-test';
import { addToDemo, answerService, fakeChurch, releasedScreen } from './fake-church';
import { addBlock, choose, openSection, openSlides } from './helpers';

const OUT = process.env.DOCS_OUT ?? 'docs/bilder';
/**
 * The designer inside ChurchTools' look (Plan.md 139): `DOCS_HOST_CSS` names the host page's stylesheet, saved
 * outside the repository (G25, G43; it never goes into it), `DOCS_DARK=1` adds ChurchTools' dark mode. With
 * `DOCS_OUT` the pictures go elsewhere than docs/bilder – for looking, not for the documentation.
 */
const HOST_CSS = process.env.DOCS_HOST_CSS ? readFileSync(process.env.DOCS_HOST_CSS, 'utf8') : null;
const DARK = process.env.DOCS_DARK === '1';
// Pictures in the host's look are for looking only: they never overwrite the documentation's.
if (HOST_CSS && !process.env.DOCS_OUT) throw new Error('DOCS_HOST_CSS nur zusammen mit DOCS_OUT.');

test.skip(!process.env.DOCS_SCREENSHOTS, 'Nur mit npm run docs:screenshots.');
test.use({ viewport: { width: 1440, height: 900 } });

// The pictures show the editor without guides – with the grid the stage looks busy (user, 2026-10-09).
// The grid is a choice of the browser (`infoscreen-designer.grid`), so it is set off before each page loads.
test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        try {
            localStorage.setItem('infoscreen-designer.grid', '0');
        } catch {
            // No storage: the default grid shows.
        }
    });
});

/** Place the chosen block by the inspector's fields. */
async function frame(page: Page, box: { x: number; y: number; width: number; height: number }): Promise<void> {
    await openSection(page, 'measures');
    for (const [key, value] of Object.entries(box)) {
        const field = page.getByTestId(`inspector-${key}`);
        await field.fill(String(value));
        await field.blur();
    }
}

async function shoot(page: Page, name: string): Promise<void> {
    await page.addStyleTag({ content: '[data-testid^="demo-notice"] { display: none !important; }' });
    if (HOST_CSS) {
        // First in the head, as in ChurchTools: the module's own rules come after the host's.
        await page.evaluate(
            ({ css, dark }) => {
                if (!document.getElementById('host-css')) {
                    const style = document.createElement('style');
                    style.id = 'host-css';
                    style.textContent = css;
                    document.head.prepend(style);
                }
                document.documentElement.classList.toggle('dark', dark);
                document.body.classList.toggle('dark', dark);
            },
            { css: HOST_CSS, dark: DARK },
        );
    }
    // Pictures and fonts; in the editor also the draft, which is saved 2 s after the last change (Plan.md 79, E).
    await page.waitForTimeout(2500);
    const status = page.getByTestId('save-status');
    if (await status.count()) await expect(status).not.toContainText('Sichert', { timeout: 15_000 });
    await page.screenshot({ path: `${OUT}/${name}.png` });
}

test('pictures for the documentation', async ({ page, baseURL }) => {
    test.setTimeout(120_000);
    await fakeChurch(page, new URL(baseURL!).origin);

    // Services appear only once an administrator allows them (0.6.0): the demo store gets settings that allow both.
    await page.goto('./'); // seeds the demo store
    await page.evaluate(() => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key)!) as {
            nextId: number;
            categories: { id: number; shorty: string }[];
            values: [number, { id: number; value: string }[]][];
        };
        const category = state.categories.find((c) => c.shorty === 'settings')!;
        const schema = (JSON.parse(state.values.flatMap(([, list]) => list)[0]!.value) as { schema: unknown }).schema;
        let entry = state.values.find(([id]) => id === category.id);
        if (!entry) state.values.push((entry = [category.id, []]));
        const existing = entry[1][0];
        const settings = existing ? (JSON.parse(existing.value) as Record<string, unknown>) : { schema, id: 'settings', kind: 'settings' };
        settings.allowedServiceIds = [1, 2];
        if (existing) existing.value = JSON.stringify(settings);
        else entry[1].push({ id: state.nextId++, value: JSON.stringify(settings) });
        localStorage.setItem(key, JSON.stringify(state));
    });

    // The look first: large appointments, so that the pictures show the cards.
    await page.goto('design');
    await openSection(page, 'design-appointments');
    await page.getByTestId('appointments-large').check();
    await openSection(page, 'design-colors');
    // Two of the church's colours with names: the palette shows on the page, the swatches in the editor (Plan.md 64).
    for (const [i, [name, hex]] of [['Gemeindeblau', '#1d4ed8'], ['Sonnengelb', '#f5b301']].entries()) {
        await page.getByTestId('palette-add').click();
        const entry = page.getByTestId('palette-entry').nth(i);
        await entry.getByTestId('palette-name').fill(name!);
        await entry.locator('input.hex').fill(hex!);
        await entry.locator('input.hex').blur();
    }
    await page.getByTestId('theme-save').click();
    await expect(page.getByTestId('theme-saved')).toBeVisible();
    // Only the colours stand open – opening them folded the appointments: the palette shows, the other three their summary (Plan.md 89).
    await shoot(page, 'design');

    // A second screen, upright, with a countdown and a picture from the media library.
    await page.goto('./');
    await page.getByTestId('new-screen').click();
    await page.getByTestId('new-name').fill('Eingang');
    await page.getByTestId('create-dialog').getByText('Hochkant').click();
    await page.getByTestId('create').click();
    await expect(page.getByTestId('slide-item')).toHaveCount(1);
    await addBlock(page, 'image');
    await page.getByTestId('block-inspector').getByTestId('pick-image').click();
    await page.getByTestId('media-library').locator('button.pick').first().click();
    await expect(page.getByTestId('media-library')).toBeHidden();
    await frame(page, { x: 0, y: 160, width: 1080, height: 608 });
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });
    await addBlock(page, 'countdown');
    await frame(page, { x: 60, y: 900, width: 960, height: 520 });
    await page.getByTestId('save').click();
    await expect(page.getByTestId('save-status')).toHaveText('Veröffentlicht');

    // The first screen's playlist.
    await page.goto('./');
    await page.getByTestId('screen-card').filter({ hasText: 'Foyer' }).getByTestId('open-editor').click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    await page.getByTestId('slide-item').nth(2).click();
    await page.getByTestId('frame-appointment-list').first().click();
    // The place goes before the room (0.17.1): where the appointment has a place, only that stands.
    await openSection(page, 'appearance');
    await page.getByTestId('show-rooms').check();
    await expect(page.locator('.editor-stage').getByTestId('list-place').first()).toContainText('Kirchsaal');
    await expect(page.getByTestId('quick-menu')).toBeVisible(); // the short menu over the list (Plan.md 79, C1)
    await expect(page.getByTestId('save-status')).toContainText('Entwurf gesichert', { timeout: 15_000 });
    // Nothing chosen for the picture of the README: the inspector shows its levels on their tinted areas (Plan.md 133) –
    // „Auf der Folie“ with the blocks, „Diese Folie“ and „Ganze Präsentation“ below (user, 2026-11-27).
    await page.keyboard.press('Escape');
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });
    await expect(page.getByTestId('level-on-slide')).toBeVisible();
    await shoot(page, 'editor');

    // Every block of the slide, with the field "Ausrichten" of the short menu open (Plan.md 79, D4).
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('ControlOrMeta+a');
    await expect(page.getByTestId('selection-box')).toBeVisible();
    await page.getByTestId('quick-menu').getByTestId('quick-chip').click();
    await expect(page.getByTestId('quick-popover').getByTestId('arrange-top')).toBeVisible();
    await shoot(page, 'mehrere');
    await page.keyboard.press('Escape');
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });

    // Groups of a group homepage: two a page, with leaders and their pictures (Plan.md 43).
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'groups');
    await openSection(page, 'group-list');
    await choose(page, 'groups-homepage', '40');
    await frame(page, { x: 60, y: 60, width: 1800, height: 960 });
    await openSection(page, 'appearance');
    await choose(page, 'groups-per-page', '2');
    // A font as a church would set it for two cards a page; the default (56 px) is meant for one.
    await openSection(page, 'font');
    await page.getByTestId('font-size').fill('44');
    await openSection(page, 'fields');
    await page.getByTestId('group-show-leaders').check();
    await page.getByTestId('group-show-leaderImages').check();
    await expect(page.locator('.editor-stage').getByTestId('group-card').first()).toBeVisible();
    await shoot(page, 'gruppen');

    // A slideshow of three library pictures (Plan.md 46), on a slide of its own.
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'slideshow');
    await frame(page, { x: 160, y: 140, width: 1600, height: 800 });
    await page.getByTestId('block-inspector').getByTestId('pick-slideshow').click();
    const library = page.getByTestId('media-library');
    for (const name of ['jugendtreff', 'fruehstueck', 'konzertabend']) {
        await library.getByTestId('media-item').filter({ hasText: name }).locator('button.pick').click();
    }
    await library.getByTestId('media-add').click();
    await expect(library).toBeHidden();
    await openSection(page, 'slideshow-images');
    await expect(page.getByTestId('slideshow-row')).toHaveCount(3);
    await openSection(page, 'appearance');
    await page.getByTestId('slideshow-seconds').fill('8');
    await page.getByTestId('slideshow-seconds').blur();
    await shoot(page, 'galerie');
    await page.getByTestId('slide-item').nth(3).click();
    await page.getByTestId('frame-groups').first().click();

    // The same slide as the TV shows it, in the full-screen preview.
    await page.getByTestId('open-preview').click();
    await expect(page.getByTestId('playlist-preview')).toBeVisible();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(3000); // the controls step aside, as on a TV
    await shoot(page, 'vorschau');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('playlist-preview')).toBeHidden();

    // The room occupancy (Plan.md 46): three rooms, one booking running, the others to come.
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'rooms');
    await frame(page, { x: 160, y: 140, width: 1600, height: 800 });
    await page.getByTestId('rooms-add-all').click();
    await openSection(page, 'appearance');
    await openSection(page, 'room-list');
    await page.getByTestId('room-entry').nth(0).getByTestId('room-hint').fill('Erdgeschoss');
    await page.getByTestId('room-entry').nth(1).getByTestId('room-hint').fill('1. OG, links');
    await page.getByTestId('room-entry').nth(2).getByTestId('room-hint').fill('Untergeschoss');
    await expect(page.locator('.editor-stage').getByTestId('room-row')).toHaveCount(3);
    await shoot(page, 'raumbelegung');

    // The visitor overview of the appointment list (PR #111): the booked room where there is one, else the place.
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'appointment-list');
    await frame(page, { x: 60, y: 60, width: 1800, height: 960 });
    await openSection(page, 'appearance');
    await choose(page, 'list-layout', 'visitor');
    await page.getByTestId('show-rooms').check();
    await expect(page.locator('.editor-stage').getByTestId('list-visitor-room').first()).toHaveText('Saal');
    await shoot(page, 'terminliste-besucher');

    // Posts of ChurchTools groups (Plan.md 33).
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'posts');
    await openSection(page, 'appearance');
    await openSection(page, 'post-groups');
    await page.getByTestId('post-group-42').check();
    await page.getByTestId('post-group-44').check();
    await frame(page, { x: 160, y: 140, width: 1600, height: 800 });
    await expect(page.locator('.editor-stage').getByTestId('posts-card')).toContainText('Sommerfreizeit');
    await shoot(page, 'beitraege');

    // A slide designed (Plan.md 79, F): a picture with corners, shadow and tone, a text with shadow and band, a turned shape chosen.
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'image');
    const inspector = page.getByTestId('block-inspector');
    await inspector.getByTestId('pick-image').click();
    await page.getByTestId('media-library').getByTestId('media-item').filter({ hasText: 'konzertabend' }).locator('button.pick').click();
    await expect(page.getByTestId('media-library')).toBeHidden();
    await frame(page, { x: 160, y: 140, width: 1040, height: 800 });
    await openSection(page, 'appearance');
    await choose(inspector, 'image-fit', 'cover');
    await choose(inspector, 'image-tone', 'darken');
    await inspector.getByTestId('image-corners').fill('48');
    await inspector.getByTestId('image-corners').blur();
    await choose(inspector, 'image-shadow', 'soft');
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });
    await addBlock(page, 'text');
    await inspector.getByTestId('text-input').fill('Konzertabend\nFreitag, 19 Uhr');
    await frame(page, { x: 240, y: 620, width: 880, height: 240 });
    const menu = page.getByTestId('quick-menu');
    await menu.getByTestId('quick-chip').and(page.getByLabel(/^Schatten/)).click();
    await choose(page.getByTestId('quick-popover'), 'text-shadow', 'strong');
    await page.keyboard.press('Escape');
    await menu.getByTestId('text-highlight').check({ force: true });
    await page.getByTestId('grid').click({ position: { x: 5, y: 5 } });
    await addBlock(page, 'shape');
    await frame(page, { x: 1320, y: 300, width: 420, height: 420 });
    await openSection(page, 'appearance');
    await inspector.getByRole('button', { name: 'Sonnengelb (#F5B301)' }).first().click();
    await inspector.getByTestId('shape-corners').fill('32');
    await inspector.getByTestId('shape-corners').blur();
    await openSection(page, 'frame-look');
    await inspector.getByTestId('inspector-opacity').fill('85');
    await inspector.getByTestId('inspector-opacity').blur();
    await inspector.getByTestId('inspector-rotation').fill('-12');
    await inspector.getByTestId('inspector-rotation').blur();
    await expect(page.getByTestId('handle-rotate')).toBeVisible();
    await shoot(page, 'gestalten');

    await page.getByTestId('save').click();
    await expect(page.getByTestId('save-status')).toHaveText('Veröffentlicht');
    // One more step, kept as a draft: the tile under "Präsentationen" carries the mark "Entwurf" (Plan.md 79, E).
    await page.getByTestId('frame-shape').first().click();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('save-status')).toContainText('Entwurf gesichert', { timeout: 15_000 });

    // A rule for Sunday morning.
    await page.goto('./');
    await page.getByTestId('screen-card').filter({ hasText: 'Foyer' }).getByTestId('open-schedule').click();
    const dialog = page.getByTestId('schedule-dialog');
    await dialog.getByTestId('add-time-rule').click();
    const rule = dialog.getByTestId('schedule-rule');
    if (await rule.getByTestId('inline-create').count()) {
        await rule.getByTestId('inline-create-name').fill('Sonntag');
        await rule.getByTestId('inline-create-save').click();
    } else {
        await rule.getByTestId('rule-playlist').click();
        await page.getByTestId('rule-playlist-option').first().click();
    }
    await dialog.getByTestId('schedule-save').click();
    await expect(dialog).toBeHidden();
    await shoot(page, 'startseite');

    await page.getByTestId('sidebar-schedules').click();
    await expect(page.getByTestId('schedule-row').first()).toBeVisible();
    await shoot(page, 'zeitplaene');

    await page.getByTestId('sidebar-playlists').click();
    await expect(page.getByTestId('playlist-card').first()).toBeVisible();
    await shoot(page, 'playlists');

    await page.getByTestId('sidebar-media').click();
    await expect(page.getByTestId('media-uses').first()).toBeVisible();
    await shoot(page, 'mediathek');

    // A band over every slide of the first screen – since 0.2.0 on its own page, "Hinweise" (Plan.md 34). Made only
    // now: the band lies over every slide, and the other pictures show the editor without it (user, 2026-10-09).
    await page.goto('hinweise');
    await page.getByTestId('new-notice').click();
    const notice = page.getByTestId('notice-dialog');
    await notice.getByTestId('banner-text').fill('Nach dem Gottesdienst: Kirchencafé im Foyer – herzlich willkommen!');
    // Standing for the picture: running text would be caught halfway in the frame.
    await choose(notice, 'banner-mode', 'static');
    await notice.getByTestId('notice-save').click();
    await expect(notice).toBeHidden();
    await expect(page.getByTestId('notice-card').first()).toBeVisible();
    await shoot(page, 'hinweise');

    // A page head as a template (Plan.md 87): a new slide with a headline and a clock, saved as a template and opened for editing.
    await page.goto('playlists');
    await page.getByTestId('playlist-card').filter({ hasText: 'Quer' }).first().getByTestId('open-playlist').click();
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'text');
    await inspector.getByTestId('text-input').fill('Gemeinde am Markt');
    await frame(page, { x: 80, y: 40, width: 1240, height: 140 });
    await page.keyboard.press('Escape');
    await addBlock(page, 'clock');
    await frame(page, { x: 1420, y: 40, width: 420, height: 140 });
    await page.keyboard.press('Escape');
    await page.keyboard.press('ControlOrMeta+a');
    await page.getByTestId('quick-more').click();
    await page.getByTestId('quick-save-template').click();
    await page.getByTestId('template-name').fill('Seitenkopf');
    await page.getByTestId('template-name-save').click();
    await expect(page.getByTestId('frame-template')).toHaveCount(1);
    await page.getByTestId('quick-more').click();
    await page.getByTestId('quick-template-edit').click();
    await expect(page.getByTestId('template-edit-bar')).toBeVisible();
    await shoot(page, 'vorlage');

    // The song sheet beside the agenda (Plan.md 121), last and on a screen of its own: the pictures above stay as they are.
    // No events are answered, so the editor shows the example of the agenda – the song "Segenslied" with its chords.
    await page.route('**/api/events**', (route) => route.fulfill({ json: { data: [] } }));
    await page.goto('./');
    await page.getByTestId('new-screen').click();
    await page.getByTestId('new-name').fill('Bühne');
    await page.getByTestId('create').click();
    await expect(page.getByTestId('slide-item')).toHaveCount(1);
    await addBlock(page, 'agenda');
    await frame(page, { x: 60, y: 60, width: 1800, height: 330 });
    await openSection(page, 'appearance');
    await choose(inspector, 'agenda-layout', 'card');
    await openSection(page, 'font');
    await page.getByTestId('font-size').fill('46');
    await page.getByTestId('font-size').blur();
    await page.keyboard.press('Escape');
    await addBlock(page, 'songsheet');
    await frame(page, { x: 60, y: 430, width: 1800, height: 590 });
    await openSection(page, 'font');
    await page.getByTestId('font-size').fill('36');
    await page.getByTestId('font-size').blur();
    await expect(page.locator('.editor-stage').getByTestId('songsheet-chord').first()).toBeVisible();
    await expect(page.locator('.editor-stage').getByTestId('agenda-card')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await shoot(page, 'liedblatt');
});

test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('the editor with its bars', async ({ page, baseURL }) => {
        await fakeChurch(page, new URL(baseURL!).origin);
        await page.goto('./');
        await page.getByTestId('screen-card').filter({ hasText: 'Foyer' }).getByTestId('open-editor').click();
        const sh = await openSlides(page);
        await sh.getByTestId('slide-item').nth(2).click(); // the appointments
        await page.getByTestId('frame-appointment-list').first().tap();
        // The block's row over the slide row (Plan.md 79, C2); the big sheet opens only with "Alle Einstellungen".
        await expect(page.getByTestId('phone-block-row')).toBeVisible();
        await shoot(page, 'handy');
    });

    // The phone page of the musicians (Plan.md 121 E2, 135): a made-up service with two songs at a released screen, the running point a song, one part tapped.
    test('the control page of the musicians', async ({ page, baseURL }) => {
        await fakeChurch(page, new URL(baseURL!).origin);
        await openControlService(page);
        const current = page.getByTestId('control-current');
        await current.getByRole('button', { name: 'Refrain' }).click();
        await expect(current.locator('.part.active')).toHaveText('Refrain');
        await shoot(page, 'steuerung');
        // The reading mode (Plan.md 138): the sheet with chords, following the running part.
        await page.getByTestId('control-read').click();
        await expect(page.getByTestId('reader-scroller')).toBeVisible();
        await shoot(page, 'steuerung-lesen');
        await page.getByTestId('reader-light').click();
        // Light reading (Plan.md 139 C).
        await shoot(page, 'steuerung-lesen-hell');
        await page.getByTestId('reader-light').click();
    });
});

// The reading mode on a tablet (Plan.md 138): an iPad upright at the music stand.
test.describe('on a tablet', () => {
    test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true });

    test('the reading mode of the musicians', async ({ page, baseURL }) => {
        await fakeChurch(page, new URL(baseURL!).origin);
        await openControlService(page);
        await page.getByTestId('control-current').getByRole('button', { name: 'Refrain' }).click();
        // The text between the title and the parts (Plan.md 148).
        await expect(page.getByTestId('reader-scroller')).toBeVisible();
        await shoot(page, 'steuerung-tablet-text');
        await page.getByTestId('control-read').click();
        await expect(page.getByTestId('reader-scroller')).toBeVisible();
        await shoot(page, 'steuerung-tablet');
    });
});

/** The phone page of the musicians with a made-up service (Plan.md 121 E2, 135): two songs at a released screen, the running point a song. */
async function openControlService(page: Page): Promise<void> {
    await answerService(page);
    await addToDemo(page, releasedScreen());
    await page.goto('steuerung');
    await expect(page.getByTestId('monitor-chip')).toContainText('Gottesdienst');
}
