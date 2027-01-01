import { type Page } from '@playwright/test';
import { expect, test } from './church-test';
import { addBlock, choose, openSection } from './helpers';

// Effects of a text (Plan.md F3): shadow and band behind the lines from the short menu, line height in the inspector.

test.use({ viewport: { width: 1440, height: 900 } });

async function newText(page: Page): Promise<void> {
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
    // A fresh slide, so nothing else stands on the stage.
    await page.getByTestId('add-slide').click();
    await addBlock(page, 'text');
}

const drawn = (page: Page) => page.locator('.editor-stage .block--text [data-testid="text-inner"]');

test('shadow and band behind the lines come from the short menu', async ({ page }) => {
    await newText(page);
    const menu = page.getByTestId('quick-menu');
    await expect(drawn(page).locator('.highlight')).toHaveCount(0);

    await menu.getByTestId('quick-chip').and(page.getByLabel(/^Schatten/)).click();
    await choose(page.getByTestId('quick-popover'), 'text-shadow', 'strong');
    await expect(page.locator('.editor-stage .block--text .text')).toHaveCSS('text-shadow', /rgba\(.*0\.8\)/);

    await menu.getByTestId('text-highlight').check({ force: true });
    const band = drawn(page).locator('.highlight');
    await expect(band).toHaveCount(1);
    await expect(band).toHaveCSS('background-color', /rgba\(.*0\.8\)/);
    await expect(band).toHaveCSS('padding-left', /^[1-9]/);

    // Off again: the field goes, the span with it.
    await menu.getByTestId('text-highlight').uncheck({ force: true });
    await expect(drawn(page).locator('.highlight')).toHaveCount(0);
});

test('the line height in the inspector changes the drawn text', async ({ page }) => {
    await newText(page);
    const text = page.locator('.editor-stage .block--text .text');
    await openSection(page, 'font');
    const inspector = page.getByTestId('block-inspector');
    await choose(inspector, 'text-line-height', 'loose');
    await expect(text).toHaveCSS('line-height', /^153\.6/);
    await choose(inspector, 'text-letter-spacing', 'wide');
    await expect(text).toHaveCSS('letter-spacing', /^[1-9]/);
    await choose(inspector, 'text-line-height', 'normal');
    await expect(text).not.toHaveCSS('line-height', /^153\.6/);
});

test('the details beside a title get a size of their own, not in the rows (Plan.md 151)', async ({ page }) => {
    await newText(page);
    await addBlock(page, 'next-appointment');
    await openSection(page, 'font');
    const inspector = page.getByTestId('block-inspector');
    const block = page.locator('.editor-stage .block--next-appointment > div').first();
    await expect(block).not.toHaveAttribute('style', /--isd-details/);
    await choose(inspector, 'text-details', 'large');
    await expect(block).toHaveAttribute('style', /--isd-details: ?1\.25/);
    await choose(inspector, 'text-details', 'normal');
    await expect(block).not.toHaveAttribute('style', /--isd-details/);

    await addBlock(page, 'appointment-list');
    await openSection(page, 'appearance');
    await choose(inspector, 'list-layout', 'rows');
    await openSection(page, 'font');
    await expect(inspector.getByTestId('font-size')).toBeVisible();
    await expect(inspector.getByTestId('text-details')).toHaveCount(0);
});

test('the place gets a size of its own in the visitor overview and the next appointment, not as cards (Plan.md 152)', async ({ page }) => {
    await newText(page);
    await addBlock(page, 'next-appointment');
    await openSection(page, 'appearance');
    const inspector = page.getByTestId('block-inspector');
    await choose(inspector, 'next-layout', 'card');
    await openSection(page, 'font');
    const block = page.locator('.editor-stage .block--next-appointment > div').first();
    await choose(inspector, 'text-place', 'large');
    await expect(block).toHaveAttribute('style', /--isd-place: ?4/);
    await expect(block).not.toHaveAttribute('style', /--isd-details/);
    // The step of the details again: the place follows them as before.
    await choose(inspector, 'text-place', 'normal');
    await expect(block).not.toHaveAttribute('style', /--isd-place/);

    // The plain look names the place only together with the rooms.
    await openSection(page, 'appearance');
    await choose(inspector, 'next-layout', 'classic');
    await openSection(page, 'font');
    await expect(inspector.getByTestId('text-place')).toBeVisible();
    await openSection(page, 'appearance');
    await inspector.getByTestId('show-rooms').uncheck();
    await openSection(page, 'font');
    await expect(inspector.getByTestId('text-details')).toBeVisible();
    await expect(inspector.getByTestId('text-place')).toHaveCount(0);

    await addBlock(page, 'appointment-list');
    await openSection(page, 'appearance');
    await choose(inspector, 'list-layout', 'visitor');
    await openSection(page, 'font');
    await expect(inspector.getByTestId('text-place')).toBeVisible();
    await openSection(page, 'appearance');
    await choose(inspector, 'list-layout', 'cards');
    await openSection(page, 'font');
    await expect(inspector.getByTestId('text-details')).toBeVisible();
    await expect(inspector.getByTestId('text-place')).toHaveCount(0);
});

test('a group card measures its description again when the details grow (Plan.md 151)', async ({ page }) => {
    await page.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^.*?\/api/, '');
        const json = (data: unknown) => route.fulfill({ json: { data } });
        if (route.request().method() !== 'GET') return json({});
        if (path === '/grouphomepages') {
            const domainAttributes = { parentGroupId: 40, childGroupIds: [41] };
            return json([{ domainType: 'grouphomepage', domainIdentifier: '1', title: 'Kleingruppen', apiUrl: 'http://localhost/api/grouphomepages/kleingruppen', domainAttributes }]);
        }
        if (path === '/grouphomepages/kleingruppen') {
            const weekday = { id: 1, name: 'Montag', nameTranslated: 'Montag', sortKey: 0 };
            const information = { note: 'Wir lesen gemeinsam in der Bibel. '.repeat(60), imageUrl: null, meetingTime: '19:00', weekday, leader: [] };
            const group = { id: 41, name: 'Bibelkreis', maxMemberCount: null, currentMemberCount: 0, requestedSeatsCount: 0, allowWaitinglist: false, information };
            return json({ showLeaders: false, showGroupImages: false, groups: [group] });
        }
        return route.fallback();
    });
    await newText(page);
    await addBlock(page, 'groups');
    const inspector = page.getByTestId('block-inspector');
    await openSection(page, 'group-list');
    await choose(inspector, 'groups-homepage', '40');
    const room = () => page.locator('.editor-stage .group-note').first().evaluate((note: HTMLElement) => parseFloat(note.style.maxHeight));
    await expect.poll(room).toBeGreaterThan(0);
    const before = await room();
    await openSection(page, 'font');
    await choose(inspector, 'text-details', 'large');
    // The line with day and time above it takes more, so the description has less.
    await expect.poll(room).toBeLessThan(before);
});
