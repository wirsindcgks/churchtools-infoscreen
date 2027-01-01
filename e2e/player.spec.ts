import { expect, test } from './church-test';
import { openSection, pickOption } from './helpers';

test.use({ viewport: { width: 1280, height: 720 } });

test('designer lists the demo screen and opens it in the player', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('screens-heading')).toHaveText('Bildschirme');
    await expect(page.getByTestId('demo-notice')).toBeVisible();
    await page.screenshot({ path: 'test-results/designer.png' });

    await page.getByTestId('screen-menu').first().click();
    const [player] = await Promise.all([page.waitForEvent('popup'), page.getByTestId('open-player').click()]);
    await expect(player.getByTestId('player')).toBeVisible();
    await expect(player.getByText('Herzlich willkommen!')).toBeVisible();
    await player.screenshot({ path: 'test-results/player-welcome.png' });
});

test('player shows real appointments from the instance', { tag: '@instanz' }, async ({ page }) => {
    await page.goto('./player?screen=demo');
    // Slide 2 (next service) after 8 s, slide 3 (list) after 18 s.
    await expect(page.getByText('Nächster Termin')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/player-next.png' });
    await expect(page.getByText('Die nächsten Termine')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/player-list.png' });
});

test('a human session left in the kiosk browser is not taken for the device account', async ({ page }) => {
    const logins: string[] = [];
    // Person 1 stays signed in whatever the token says – as with a session the token cannot replace.
    await page.route('**/api/whoami**', async (route) => {
        const url = new URL(route.request().url());
        if (url.searchParams.has('login_token')) logins.push(url.searchParams.get('user_id') ?? '');
        await route.fulfill({ json: { data: { id: 1, firstName: 'Mensch', lastName: 'Vorort' } } });
    });
    await page.goto('./player?screen=demo&login_token=geraet&user_id=22');
    await expect(page.getByRole('alert')).toContainText('nicht der Geräte-Benutzer (Person 22)');
    await expect(page.getByRole('alert')).not.toContainText('Mensch');
    expect(logins).toContain('22');
});

test('way B: the player takes the token from the fragment, where it survives the ChurchTools redirect (G9)', async ({ page }) => {
    const logins: string[] = [];
    await page.route('**/api/whoami**', async (route) => {
        const url = new URL(route.request().url());
        if (url.searchParams.has('login_token')) logins.push(url.searchParams.get('login_token') ?? '');
        await route.fulfill({ json: { data: { id: 1, firstName: 'Mensch', lastName: 'Vorort' } } });
    });
    // As after the redirect: the query no longer carries the token, the fragment does.
    await page.goto('./player?screen=demo&user_id=22#login_token=geraet&user_id=22');
    await expect(page.getByRole('alert')).toContainText('Person 22');
    expect(logins).toContain('geraet');
});

test('way B: the address bar keeps the token in query and fragment, so a manual reload signs in again', async ({
    page,
}) => {
    await page.route('**/api/whoami**', (route) =>
        route.fulfill({ json: { data: { id: 22, firstName: 'Infoscreen', lastName: 'Foyer' } } }),
    );
    // As after the redirect: the query no longer carries the token, the fragment does.
    await page.goto('./player?screen=demo&user_id=22#login_token=geraet&user_id=22');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();

    const url = new URL(page.url());
    expect(url.searchParams.get('login_token')).toBe('geraet');
    expect(url.searchParams.get('screen')).toBe('demo');
    expect(new URLSearchParams(url.hash.slice(1)).get('login_token')).toBe('geraet');

    const reload = page.waitForRequest((r) => r.isNavigationRequest());
    await page.reload();
    expect(new URL((await reload).url()).searchParams.get('login_token')).toBe('geraet');
});

test('way B: the nightly reload goes through the address with the token, so the session is renewed daily (G32)', async ({
    page,
}) => {
    // Two hours of fake time run every timer of the player; WebKit needs longer for that than the default 30 s.
    test.setTimeout(120_000);
    await page.clock.install({ time: new Date('2026-09-26T02:50:00') });
    await page.route('**/api/whoami**', (route) =>
        route.fulfill({ json: { data: { id: 22, firstName: 'Infoscreen', lastName: 'Foyer' } } }),
    );
    // Before reloading, the player fetches the page and looks for its bundle (canReload); the dev server has none.
    await page.route('**/player?**', (route) =>
        route.request().isNavigationRequest()
            ? route.fallback()
            : route.fulfill({ contentType: 'text/html', body: '<script src="/ccm/infoscreen-designer/assets/index.js"></script>' }),
    );
    await page.goto('./player?screen=demo&user_id=22#login_token=geraet&user_id=22');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    let reload: URL | null = null;
    page.on('request', (r) => {
        if (r.isNavigationRequest() && new URL(r.url()).searchParams.get('login_token') === 'geraet') reload = new URL(r.url());
    });
    // Minute by minute: before reloading, the player fetches the page with a timeout (canReload); one jump of two
    // hours would let that timeout run out in fake time before the real fetch answers.
    for (let minute = 0; minute < 120 && !reload; minute++) await page.clock.runFor('01:00');
    await expect.poll(() => reload).not.toBeNull();
    const url = reload as unknown as URL;
    expect(url.searchParams.get('screen')).toBe('demo');
});

test('an unknown screen is named, not shown as a black page', async ({ page }) => {
    await page.goto('./player?screen=gibt-es-nicht');
    await expect(page.getByRole('alert')).toContainText('gibt-es-nicht');
});

test('digits on the stage have equal width, so a clock does not twitch', async ({ page }) => {
    await page.goto('./player?screen=demo');
    const slide = page.locator('.player .slide').first();
    await expect(slide).toHaveCSS('font-variant-numeric', 'tabular-nums');
    // Inter has proportional digits by default: without tabular figures "1111" is narrower than "0000".
    const widths = await slide.evaluate(async (element) => {
        await document.fonts.load('400 100px "ISD Inter"');
        const measure = (text: string) => {
            const span = document.createElement('span');
            // Longhands only: the `font` shorthand would reset font-variant-numeric.
            span.style.cssText = 'font-family: "ISD Inter"; font-size: 100px; position: absolute; white-space: nowrap';
            span.textContent = text;
            element.append(span);
            const width = span.getBoundingClientRect().width;
            span.remove();
            return width;
        };
        return [measure('1111'), measure('0000')];
    });
    expect(Math.abs(widths[0]! - widths[1]!)).toBeLessThan(1);
});

test('while loading, a slide is put together in the theme colours – and stands still for those who asked for less motion', async ({ page }) => {
    // ChurchTools does not answer yet: the player stays in its loading state.
    await page.route('**/api/whoami**', () => new Promise(() => {}));
    await page.goto('./player?screen=demo');
    const loading = page.getByTestId('player-loading');
    // The screen's name is not known yet: its address stands in.
    await expect(loading).toHaveText('demo');
    // No theme known yet on a first start: the theme's defaults.
    await expect(loading).toHaveCSS('background-color', 'rgb(30, 41, 59)');
    await expect(loading.locator('.piece.title')).toHaveCSS('animation-name', /^piece-title/);
    await page.screenshot({ path: 'test-results/player-loading.png' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(loading.locator('.piece.title')).toHaveCSS('animation-name', 'none');
});

test('kiosk: the halves of the stage page back and forward, and only on an interactive screen', async ({ page }) => {
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('kiosk-forward')).toHaveCount(0);
    await expect(page.getByTestId('kiosk-back')).toHaveCount(0);

    await page.goto('./');
    await page.getByTestId('screen-menu').first().click();
    await page.getByTestId('screen-settings-open').click();
    await page.getByTestId('section-screen-interaction-toggle').click();
    await page.getByTestId('settings-interactive').check();
    await page.getByTestId('settings-save').click();
    await expect(page.getByTestId('screen-settings')).toHaveCount(0);

    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    // Arrows "always" (the default): there before anyone taps (Plan.md 127 C).
    await expect(page.getByTestId('kiosk-arrow-back')).toBeVisible();
    await expect(page.getByTestId('kiosk-arrow-forward')).toBeVisible();
    await page.screenshot({ path: 'test-results/player-kiosk.png' });
    await page.getByTestId('kiosk-forward').click();
    await expect(page.getByText('Nächster Termin')).toBeVisible();
    await expect(page.getByText('Herzlich willkommen!')).toHaveCount(0);
    await page.getByTestId('kiosk-back').click();
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
});

test('kiosk: arrows set to "after the first tap" appear with it (Plan.md 127 C)', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('screen-menu').first().click();
    await page.getByTestId('screen-settings-open').click();
    await page.getByTestId('section-screen-interaction-toggle').click();
    await page.getByTestId('settings-interactive').check();
    await page.getByTestId('settings-arrows').selectOption('after-tap');
    await page.getByTestId('settings-save').click();
    await expect(page.getByTestId('screen-settings')).toHaveCount(0);

    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('kiosk-arrow-forward')).toHaveCount(0);
    await expect(page.getByTestId('player')).toHaveCSS('cursor', 'none');
    await page.getByTestId('kiosk-forward').click();
    await expect(page.getByTestId('kiosk-arrow-forward')).toBeVisible();
    await expect(page.getByTestId('kiosk-arrow-back')).toBeVisible();
    await expect(page.getByTestId('player')).toHaveCSS('cursor', 'auto');
});

test('"per Klick" at a released screen: the first slide stays, no bar; at an unreleased one it runs by time (Plan.md 124 C)', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await openSection(page, 'playlist');
    await page.getByTestId('playlist-progress').check();
    await pickOption(page, 'playlist-advance', 'Per Klick');
    await page.getByTestId('save').click();
    await expect(page.getByTestId('save-status')).toHaveText('Veröffentlicht');

    // Not released yet: nobody could ever click, so it runs by time – with its bar.
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('slide-progress')).toBeVisible();

    // Release the screen in the settings (the page for it needs a ChurchTools session).
    await page.evaluate(() => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key) ?? '');
        const settings = state.categories.find((c: { shorty: string }) => c.shorty === 'settings');
        const text = JSON.stringify({ schema: { major: 1, minor: 71 }, id: 'settings', kind: 'settings', clickScreenIds: ['demo-screen'] });
        const list = state.values.find(([id]: [number]) => id === settings.id)[1];
        list.push({ id: state.nextId++, value: text });
        localStorage.setItem(key, JSON.stringify(state));
    });
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('slide-progress')).toHaveCount(0);
    // The first slide has 8 seconds; by time the second would be on by now.
    await page.waitForTimeout(10_000);
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await expect(page.getByTestId('slide-progress')).toHaveCount(0);
});

test('presenter at the device: page keys step, forward starts over after the last slide, nothing happens by time or without the setting (Plan.md 124 E)', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('./');
    await page.getByTestId('open-editor').first().click();
    await openSection(page, 'playlist');
    await pickOption(page, 'playlist-advance', 'Per Klick');
    await page.getByTestId('save').click();
    await expect(page.getByTestId('save-status')).toHaveText('Veröffentlicht');
    // Release the screen (the page for it needs a ChurchTools session).
    await page.evaluate(() => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key) ?? '');
        const settings = state.categories.find((c: { shorty: string }) => c.shorty === 'settings');
        const text = JSON.stringify({ schema: { major: 1, minor: 71 }, id: 'settings', kind: 'settings', clickScreenIds: ['demo-screen'] });
        const list = state.values.find(([id]: [number]) => id === settings.id)[1];
        list.push({ id: state.nextId++, value: text });
        localStorage.setItem(key, JSON.stringify(state));
    });

    // Without the setting the keys do nothing.
    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await page.keyboard.press('PageDown');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();

    await page.goto('./');
    await page.getByTestId('screen-menu').first().click();
    await page.getByTestId('screen-settings-open').click();
    await page.getByTestId('section-screen-interaction-toggle').click();
    await page.getByTestId('settings-presenter').check();
    await page.getByTestId('settings-save').click();
    await expect(page.getByTestId('screen-settings')).toHaveCount(0);

    await page.goto('./player?screen=demo');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    // The first slide holds at the start: back does nothing.
    await page.keyboard.press('PageUp');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    await page.keyboard.press('PageDown');
    await expect(page.getByText('Nächster Termin')).toBeVisible();
    await page.keyboard.press('b');
    await expect(page.locator('.stage-black')).toBeVisible();
    await page.keyboard.press('PageDown');
    await expect(page.locator('.stage-black')).toHaveCount(0);
    await expect(page.getByText('Nächster Termin')).toBeVisible();
    await page.keyboard.press('PageUp');
    await expect(page.getByText('Herzlich willkommen!')).toBeVisible();
    // Forward past the last slide: it starts over at the first (user, 2026-11-27).
    let back = false;
    for (let i = 0; i < 20 && !back; i++) {
        await page.keyboard.press('PageDown');
        await page.waitForTimeout(400);
        back = await page.getByText('Herzlich willkommen!').isVisible();
    }
    expect(back).toBe(true);
});
