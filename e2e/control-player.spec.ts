import { expect, test, type Page } from '@playwright/test';
import { answerService, fakeChurch } from './fake-church';

// The player and the phone page together (Plan.md 148): the player reports agenda and part, the phone takes them from there. Both pages
// share the demo store of the browser; nothing is read from or written to the instance.

/** A device login is what lets a player report – here its place is taken by leaving out the question. */
async function openPlayer(page: Page): Promise<void> {
    await page.route('**/src/player/data.ts*', async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replaceAll('if (!login) return;', '') });
    });
    await page.goto('player?screen=demo');
    await expect(page.locator('.block--songsheet').first()).toBeVisible();
}

/** The demo screen shows a songsheet and is released for rehearsals. */
async function seed(page: Page): Promise<void> {
    await page.goto('./');
    await page.waitForFunction(() => localStorage.getItem('infoscreen-designer.demo-store') !== null);
    await page.evaluate(() => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key)!) as { nextId: number; categories: { id: number; shorty: string; name: string }[]; values: [number, { id: number; value: string }[]][] };
        const docs = state.values.flatMap(([, list]) => list).map((entry) => ({ entry, doc: JSON.parse(entry.value) as Record<string, unknown> & { schema?: unknown; id?: string; kind?: string; blocks?: Record<string, unknown>[] } }));
        const schema = docs.find((d) => d.doc.schema)!.doc.schema;
        for (const { entry, doc } of docs) {
            if (doc.kind !== 'slide') continue;
            const style = doc.blocks!.find((b) => b.style)?.style ?? { fontSize: 44 };
            doc.blocks = [{ id: `sheet-${doc.id}`, type: 'songsheet', x: 80, y: 80, width: 1700, height: 900, calendarIds: [1], showChords: true, pageByTime: false, nextLeadMinutes: 3, style }];
            entry.value = JSON.stringify(doc);
        }
        const put = (shorty: string, doc: unknown) => {
            let category = state.categories.find((c) => c.shorty === shorty);
            if (!category) state.categories.push((category = { id: state.nextId++, shorty, name: shorty }));
            let list = state.values.find(([id]) => id === category!.id);
            if (!list) state.values.push((list = [category.id, []]));
            list[1].push({ id: state.nextId++, value: JSON.stringify(doc) });
        };
        put('settings', { schema, kind: 'settings', id: 'settings', rehearsalScreenIds: ['demo-screen'] });
        put('steuerung', { kind: 'rehearsalCatalog', screens: [{ id: 'demo-screen', name: 'Bühne' }], playlists: [], clickScreens: [], at: new Date().toISOString() });
        put('status', { kind: 'heartbeat' });
        localStorage.setItem(key, JSON.stringify(state));
    });
}

test('a tap on one phone reaches the screen, and a second phone through the screen, without asking for the agenda itself', async ({ context, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const [player, first, second] = [await context.newPage(), await context.newPage(), await context.newPage()];
    for (const page of [player, first, second]) {
        await fakeChurch(page, origin);
        await page.route('**/logo', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
        await answerService(page);
    }
    let asked = 0;
    second.on('request', (request) => {
        if (request.url().includes('q=churchservice')) asked++;
    });
    await seed(first);
    await openPlayer(player);
    const reported = () =>
        player.evaluate(() => {
            const state = JSON.parse(localStorage.getItem('infoscreen-designer.demo-store')!) as { values: [number, { value: string }[]][] };
            return state.values.flatMap(([, list]) => list).map((v) => JSON.parse(v.value) as { kind?: string; live?: { index: number }; choice?: { section: number } | null }).find((d) => d.kind === 'position');
        });
    await expect.poll(async () => (await reported())?.live?.index, { timeout: 15_000 }).toBe(2);
    await first.goto('steuerung');
    await second.goto('steuerung');
    await expect(second.getByTestId('control-now')).toContainText('Strophe 1');
    await first.getByTestId('control-current').getByRole('button', { name: 'Refrain' }).click();
    await expect.poll(async () => (await reported())?.choice?.section, { timeout: 10_000 }).toBe(1);
    await expect(second.getByTestId('control-now')).toContainText('Refrain', { timeout: 10_000 });
    expect(asked).toBeLessThanOrEqual(2);
});
