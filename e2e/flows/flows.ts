/**
 * The fixed paths every pull request walks (Plan.md 149, T1): what must never break, in the made-up church of the click test –
 * no instance, no secrets. `npm run flows` (LocalTests.md). Few on purpose; everything finer belongs in a unit test.
 */
import { expect, test, type Page } from '@playwright/test';
import { answerChurch, settle, type Church } from '../crawl/church';
import { addToDemo } from '../fake-church';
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

test('die vorherige Fassung lässt sich laden und wieder veröffentlichen', async ({ page }) => {
    await openEditor(page);
    await writeWelcome(page, 'Willkommen im Advent');
    await publish(page);
    await writeWelcome(page, 'Aus Versehen veröffentlicht');
    await publish(page);
    await page.getByTestId('editor-more').click();
    await page.getByTestId('more-previous').click();
    await page.getByRole('button', { name: 'Laden', exact: true }).click();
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

test('eine Sofortmeldung füllt nur die gewählten Bildschirme und passt quer und hoch', async ({ page }) => {
    const screen = (id: string, slug: string, width: number, height: number) => ({
        shorty: 'screens',
        name: 'Screens',
        doc: { kind: 'screen', id, slug, name: slug, stage: { width, height }, defaultPlaylistId: 'demo-playlist', schedule: [], revision: 1 },
    });
    const title = 'Gottesdienst fällt heute aus – bitte Parkplatz sofort räumen, danke euch allen!!'.slice(0, 80);
    const text = `Donaudampfschifffahrtsgesellschaftskapitänsmützenhalterungsbefestigungsschraubendreher${'x'.repeat(60)}\n${'Wir sehen uns nächsten Sonntag wieder. '.repeat(5)}`.slice(0, 300);
    await addToDemo(page, [
        screen('hoch-screen', 'hoch', 1080, 1920),
        screen('anderer-screen', 'anderer', 1920, 1080),
        { shorty: 'playlists', name: 'Playlists', doc: { kind: 'alert', id: 'alert', title, text, look: 'urgent', until: '2099-01-01T00:00', screenIds: ['demo-screen', 'hoch-screen'], revision: 1, updatedBy: 'Anna Beispiel', updatedAt: '2027-01-01T09:00:00Z' } },
    ]);

    for (const slug of ['demo', 'hoch']) {
        await page.goto(`./player?screen=${slug}`);
        const alert = page.getByTestId('alert');
        await expect(alert).toContainText('Gottesdienst fällt heute aus');
        // Nothing reaches beyond the stage, neither below nor to the side.
        await expect
            .poll(() =>
                alert.evaluate((view) => {
                    const outer = view.getBoundingClientRect();
                    return [...view.querySelectorAll('h1, p, svg')].every((el) => {
                        const box = el.getBoundingClientRect();
                        return box.top >= outer.top && box.bottom <= outer.bottom && box.left >= outer.left && box.right <= outer.right && el.scrollWidth <= el.clientWidth + 1;
                    });
                }),
            )
            .toBe(true);
    }

    await page.goto('./player?screen=anderer');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('alert')).toHaveCount(0);
});

test('eine Sofortmeldung „Information“ liegt über Band und Bedienung und verschwindet zur Endzeit', async ({ page }) => {
    await addToDemo(page, [
        { shorty: 'playlists', name: 'Playlists', doc: { kind: 'playlist', id: 'band-playlist', name: 'Mit Band', slideIds: ['demo-welcome'], stage: { width: 1920, height: 1080 }, revision: 1, banner: { text: 'Kaffee im Foyer', mode: 'static', height: 120, background: '#1e293b', style: { fontFamily: 'lato', fontSize: 48, color: '#ffffff' } } } },
        { shorty: 'screens', name: 'Screens', doc: { kind: 'screen', id: 'touch-screen', slug: 'touch', name: 'Touch', stage: { width: 1920, height: 1080 }, defaultPlaylistId: 'band-playlist', schedule: [], revision: 1, interactive: true } },
        { shorty: 'playlists', name: 'Playlists', doc: { kind: 'alert', id: 'alert', title: 'Bitte Parkplatz räumen', look: 'note', until: '2099-01-01T00:00', screenIds: ['touch-screen'], revision: 1, updatedBy: 'Anna Beispiel', updatedAt: '2027-01-01T09:00:00Z' } },
    ]);
    await page.clock.install();
    await page.goto('./player?screen=touch');
    const alert = page.getByTestId('alert');
    await expect(alert.locator('.bar')).toBeVisible();
    await expect(page.getByTestId('banner')).toBeAttached();
    await expect(page.getByTestId('kiosk-forward')).toBeAttached();
    // The middle, the lower edge with the band and the left half with its tap zone.
    const onTop = () =>
        alert.evaluate((view) => {
            const box = view.getBoundingClientRect();
            const middle = [box.left + box.width / 2, box.top + box.height / 2];
            const points = [middle, [middle[0]!, box.bottom - 3], [box.left + 3, middle[1]!]];
            return points.every(([x, y]) => view.contains(document.elementFromPoint(x!, y!)));
        });
    await expect.poll(onTop).toBe(true);

    await page.clock.setSystemTime(new Date('2099-01-02T12:00:00Z'));
    await expect(alert).toHaveCount(0);
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
});

test('eine Sofortmeldung über die Oberfläche senden, ändern und beenden', async ({ page }) => {
    await page.goto('./hinweise');
    await page.getByTestId('new-alert').click();
    const dialog = page.getByTestId('alert-dialog');
    await dialog.getByTestId('alert-title').fill('Gottesdienst fällt aus');
    await expect(dialog.getByTestId('alert-screen-demo-screen')).toBeChecked();
    await dialog.getByTestId('alert-send').click();
    await expect(dialog).toBeHidden();
    const card = page.getByTestId('alert-card');
    await expect(card).toContainText('Gottesdienst fällt aus');

    const alert = page.getByTestId('player').getByTestId('alert');
    await page.goto('./player?screen=demo');
    await expect(alert).toContainText('Gottesdienst fällt aus');
    await page.goto('./');
    await expect(page.getByTestId('screen-alert').first()).toContainText('Sofortmeldung bis');

    await page.goto('./hinweise');
    await expect(card.getByTestId('alert-card-unknown')).toContainText('keine Rückmeldung');
    await page.getByTestId('alert-edit').click();
    await expect(dialog.getByTestId('alert-title')).toHaveValue('Gottesdienst fällt aus');
    await dialog.getByTestId('alert-title').fill('Bitte Parkplatz räumen');
    await dialog.getByTestId('alert-send').click();
    await expect(dialog).toBeHidden();
    await expect(card).toContainText('Bitte Parkplatz räumen');

    await page.getByTestId('alert-end').click();
    await page.getByTestId('confirm-ok').click();
    await expect(card).toHaveCount(0);
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(alert).toHaveCount(0);
});

test('„Zurück“ im Browser wirft einen geänderten Zeitplan oder eine Sofortmeldung nicht ungefragt weg', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('sidebar-schedules').click();
    await page.getByTestId('schedule-preview').first().click();
    const dialog = page.getByTestId('schedule-dialog');
    await dialog.getByTestId('add-time-rule').click();
    await page.goBack();
    await page.getByTestId('confirm-cancel').click();
    await expect(dialog.getByTestId('schedule-rule')).toHaveCount(1);
    await expect(page).toHaveURL(/zeitplaene/);
    await page.goBack();
    await page.getByTestId('confirm-ok').click();
    await expect(page.getByTestId('open-editor').first()).toBeVisible();

    await page.getByTestId('sidebar-notices').click();
    await page.getByTestId('new-alert').click();
    await page.getByTestId('alert-title').fill('Gottesdienst fällt aus');
    await page.goBack();
    await page.getByTestId('confirm-cancel').click();
    await expect(page.getByTestId('alert-title')).toHaveValue('Gottesdienst fällt aus');
    // Nothing typed: no question.
    await page.getByTestId('alert-title').fill('');
    await page.goBack();
    await expect(page.getByTestId('open-editor').first()).toBeVisible();
});

test('fällt ChurchTools aus oder fehlt ein Recht, sagen es die Seiten in verständlichen Worten', async ({ page }) => {
    state.church = 'offline';
    for (const path of ['./', './hinweise', './zeitplaene', './steuerung']) {
        await page.goto(path);
        await expect(page.getByText('In ChurchTools ist ein Fehler aufgetreten (503)').first()).toBeVisible();
        await expect(page.locator('body')).not.toContainText('Request failed');
    }
    state.church = 'powerless';
    await page.goto('./steuerung');
    await expect(page.getByText('Dir fehlt in ChurchTools das Recht dazu').first()).toBeVisible();
});

test('eine Sofortmeldung steht auch auf einem Gerät, dessen Uhr drei Stunden falsch geht', async ({ page }) => {
    const hour = 3_600_000;
    const wall = (ms: number) => new Date(ms).toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' }).replace(' ', 'T').slice(0, 16);
    await addToDemo(page, [
        { shorty: 'playlists', name: 'Playlists', doc: { kind: 'alert', id: 'alert', title: 'Bitte Parkplatz räumen', look: 'urgent', until: wall(Date.now() + hour), screenIds: ['demo-screen'], revision: 1, updatedBy: 'Anna Beispiel', updatedAt: new Date().toISOString() } },
    ]);
    // As ChurchTools does with every answer; the player measures the device's clock by it.
    await page.route('**/api/info', (route) => route.fulfill({ headers: { date: new Date().toUTCString() }, json: { siteName: 'Gemeinde am Markt' } }));
    await page.clock.install({ time: Date.now() + 3 * hour });
    await page.goto('./player?screen=demo');
    await expect(page.getByTestId('alert')).toContainText('Bitte Parkplatz räumen');
});

test('ein Fenster hält die Tastatur bei sich, schließt mit Escape und gibt den Fokus zurück', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('sidebar-playlists').click();
    const opener = page.getByTestId('playlist-menu').first();
    await opener.focus();
    await page.keyboard.press('Enter');
    await page.getByTestId('duplicate-playlist').focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByTestId('duplicate-dialog');
    await expect(dialog).toBeVisible();
    for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
});

test('nach dem Einfügen schreibt die Eingabetaste im neuen Baustein und öffnet nicht wieder die Auswahl', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await addBlock(page, 'text');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block-sheet')).toHaveCount(0);
    await expect(page.locator('[contenteditable="true"], textarea:focus').first()).toBeVisible();
});

test('eine laufende Sofortmeldung steht auch in „Zeitpläne“ und in der Steuerung', async ({ page }) => {
    const until = '2099-01-01T10:30';
    // The screen itself tells the phones: they may not read the alert. A device login lets it report; here the question is left out.
    await page.route('**/src/player/data.ts*', async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replaceAll('if (!login) return;', '') });
    });
    await addToDemo(page, [
        { shorty: 'playlists', name: 'Playlists', doc: { kind: 'alert', id: 'alert', title: 'Bitte Parkplatz räumen', look: 'urgent', until, screenIds: ['demo-screen'], revision: 1, updatedBy: 'Anna Beispiel', updatedAt: new Date().toISOString() } },
    ]);
    // Released for rehearsals: only such a screen reports where it stands.
    await page.evaluate(() => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key)!) as { values: [number, { value: string }[]][] };
        for (const entry of state.values.flatMap(([, list]) => list)) {
            const doc = JSON.parse(entry.value) as { kind?: string };
            if (doc.kind === 'settings') entry.value = JSON.stringify({ ...doc, rehearsalScreenIds: ['demo-screen'] });
            if (doc.kind === 'rehearsalCatalog') entry.value = JSON.stringify({ ...doc, screens: [{ id: 'demo-screen', name: 'Bühne' }], playlists: [] });
        }
        localStorage.setItem(key, JSON.stringify(state));
    });
    await page.goto('./player?screen=demo');
    await expect(page.getByTestId('alert')).toBeVisible();
    await expect.poll(() => page.evaluate((text) => Object.values(localStorage).some((v) => v.includes(text)), `\\"alert\\":\\"${until}`), { timeout: 15_000 }).toBe(true);
    await page.goto('./zeitplaene');
    await expect(page.getByTestId('schedule-alert')).toContainText('Sofortmeldung bis');
    await page.goto('./steuerung');
    await expect(page.getByTestId('control-alert')).toContainText('10:30 Uhr');
});
