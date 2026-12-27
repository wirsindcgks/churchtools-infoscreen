/**
 * The fixed paths every pull request walks (Plan.md 149, T1): what must never break, in the made-up church of the click test –
 * no instance, no secrets. `npm run flows` (LocalTests.md). Few on purpose; everything finer belongs in a unit test.
 */
import { expect, test, type Page } from '@playwright/test';
import { answerChurch, settle, type Church } from '../crawl/church';
import { addBlock, openSection } from '../helpers';

let state: { church: Church };
let errors: string[];
/** Blocks that failed: the player leaves them out and only says so in the console (`src/player/faults.ts`). */
let faults: string[];

test.beforeEach(async ({ page, baseURL }) => {
    state = { church: 'normal' };
    errors = [];
    faults = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && m.text().startsWith('Baustein „') && faults.push(m.text()));
    await answerChurch(page, new URL(baseURL!).origin, state, () => undefined);
    await settle(page);
});
test.afterEach(() => {
    expect(errors).toEqual([]);
    expect(faults).toEqual([]);
});

/** How many screens the device keeps for a start without ChurchTools (`src/player/cache.ts`); runs in the page. */
function offlineCopies(): Promise<number> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('infoscreen-player', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('state');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const count = request.result.transaction('state').objectStore('state').count();
            count.onsuccess = () => {
                request.result.close();
                resolve(count.result);
            };
            count.onerror = () => reject(count.error);
        };
    });
}

async function openEditor(page: Page): Promise<void> {
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await expect(page.getByTestId('slide-item')).toHaveCount(3);
}

async function publish(page: Page): Promise<void> {
    await page.getByTestId('save').click();
    await expect(page.getByTestId('save-status')).toHaveText('Veröffentlicht');
}

async function writeWelcome(page: Page, text: string): Promise<void> {
    await page.getByTestId('frame-text').first().click();
    await page.getByTestId('text-input').fill(text);
    await page.getByTestId('text-input').blur();
}

test('eine neue Präsentation anlegen, füllen und veröffentlichen', async ({ page }) => {
    await page.goto('./playlists');
    await page.getByTestId('new-playlist').click();
    await page.getByTestId('new-playlist-name').fill('Sommerfest');
    await page.getByTestId('create-playlist').click();
    await expect(page.locator('.editor-stage .stage').first()).toBeVisible();
    await addBlock(page, 'text');
    await page.getByTestId('text-input').fill('Alle sind eingeladen');
    await page.getByTestId('text-input').blur();
    await publish(page);
    await page.goto('./playlists');
    await expect(page.getByText('Sommerfest').first()).toBeVisible();
    await expect(page.getByText('Alle sind eingeladen').first()).toBeVisible();
});

test('eine Änderung kommt erst mit dem Veröffentlichen auf den Bildschirm', async ({ page }) => {
    await openEditor(page);
    await writeWelcome(page, 'Willkommen im Advent');
    await expect(page.getByTestId('save-status')).toContainText('Entwurf');
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();

    // The draft waited in the store.
    await openEditor(page);
    await expect(page.locator('.editor-stage').getByText('Willkommen im Advent').first()).toBeVisible();
    await publish(page);
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Willkommen im Advent')).toBeVisible();
});

test('eine abgelaufene Folie verschwindet vom Bildschirm und steht blass in der Leiste', async ({ page }) => {
    await openEditor(page);
    await openSection(page, 'slide');
    await page.getByTestId('slide-until').fill('2020-01-01T00:00');
    await page.getByTestId('slide-until').blur();
    await expect(page.getByTestId('slide-duration').first()).toContainText('abgelaufen');
    await expect(page.getByTestId('slide-item').first()).toHaveClass(/disabled/);
    await publish(page);
    await page.goto('./player?screen=demo');
    // Sooner than the first slide would have run out (8 s): the screen starts with the second one.
    await expect(page.getByTestId('player').getByText('Jugendtreff').first()).toBeVisible({ timeout: 5000 });
    await expect(page.getByText('Herzlich willkommen!')).toHaveCount(0);
});

test('der Bildschirm zeigt nach einem Neustart den letzten Stand, wenn ChurchTools nicht antwortet', async ({ page }) => {
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('stale')).toHaveCount(0);
    // The copy for the restart is written once the data has come, a moment after the first picture.
    await expect.poll(() => page.evaluate(offlineCopies)).toBe(1);
    state.church = 'offline';
    await page.reload();
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('stale')).toBeVisible();
});

test('ein fehlerhafter Baustein lässt den Rest der Folie stehen', async ({ page }) => {
    // Only the block "Uhr" fails: the dev server serves every component on its own, so this one can be replaced by a broken one.
    await page.route(/\/ClockView\.vue(\?|$)/, (route) =>
        route.fulfill({
            contentType: 'text/javascript',
            body: "export default { props: ['block'], setup() { throw new Error('kaputt'); } };",
        }),
    );
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByText('Gemeinde am Markt').first()).toBeVisible();
    await expect.poll(() => faults.length).toBe(1);
    expect(faults[0]).toContain('Baustein „clock“ auf der Folie „Willkommen“');
    // Expected here; every other path must stay without.
    faults = [];
});
