/**
 * The click test: it opens every page of the designer in a made-up church and clicks through whatever it finds – no written
 * path, so it also reaches what no other test thinks of. `npm run crawl` (LocalTests.md); not part of `npm run smoke`.
 *
 * It only knows faults one can see without knowing what a page is for (`inspect`). Heavy ones (`HEAVY`) fail the test, the
 * rest stands in `crawl-results/report.md`. The order of the clicks hangs on `CRAWL_SEED`, so a finding can be repeated.
 */
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { addBlock, openInspectorOnPhone } from '../helpers';
import { answerChurch, settle, startRehearsal, TEMPLATE_ID, type Church } from './church';
import { OUT, type AreaResult } from './report';

const BUDGET_MS = Number(process.env.CRAWL_MS ?? 20_000);
const SEED = Number(process.env.CRAWL_SEED ?? 1);
const BASE = '/ccm/infoscreen-designer/';
const HANGS_MS = 2000;
const HEAVY = /^(Ausnahme|Reagiert|Vue|Leere Seite|Rohtext|Seite rollt seitlich)/;

interface Area {
    name: string;
    path?: string;
    church?: Church;
    /** ChurchTools stops answering once the page is open. */
    breaksDown?: boolean;
    /** Data beyond `settle`, once before the first visit. */
    seed?: (page: Page) => Promise<void>;
    /** From the opened page to where the clicking starts. */
    enter?: (page: Page) => Promise<void>;
    /** Nothing to click there. */
    still?: boolean;
    /** Controls in here come first. */
    focus?: string;
}

const openEditor = async (page: Page): Promise<void> => {
    await page.getByTestId('open-editor').first().click();
    await expect(page.locator('.editor-stage .stage').first()).toBeVisible();
};

const SETUP_PAGES = ['', 'gruppen', 'fernseher', 'mediathek', 'dienste', 'raeume', 'kalender', 'personen', 'musiker'];
const BLOCKS = [
    'text', 'image', 'shape', 'line', 'clock', 'appointment-list', 'next-appointment', 'church-header', 'web', 'qr', 'countdown', 'agenda', 'songsheet',
    'posts', 'groups', 'people', 'slideshow', 'rooms', 'video', 'social',
];

const AREAS: Area[] = [
    { name: 'start' },
    ...['zeitplaene', 'hinweise', 'playlists', 'mediathek', 'design', 'verlauf', 'ueber'].map((path) => ({ name: path, path })),
    ...SETUP_PAGES.map((page) => ({ name: page ? `einstellungen-${page}` : 'einstellungen', path: page ? `einstellungen/${page}` : 'einstellungen' })),
    { name: 'editor', enter: openEditor },
    { name: 'vorlage', path: `design/vorlagen/${TEMPLATE_ID}` },
    ...BLOCKS.map((type): Area => ({
        name: `baustein-${type}`,
        focus: '[data-testid="block-inspector"]',
        enter: async (page) => {
            await openEditor(page);
            await addBlock(page, type);
            await openInspectorOnPhone(page);
        },
    })),
    { name: 'steuerung', path: 'steuerung' },
    { name: 'steuerung-probe', path: 'steuerung', seed: startRehearsal },
    { name: 'player', path: 'player?screen=demo', still: true },
    { name: 'unbekannte-seite', path: 'gibt-es-nicht' },
    { name: 'editor-ohne-rechte', church: 'powerless', enter: openEditor },
    { name: 'editor-abbruch', enter: openEditor, breaksDown: true },
    { name: 'steuerung-abbruch', path: 'steuerung', breaksDown: true },
    ...(['powerless', 'offline'] as const).flatMap((church) => {
        const suffix = church === 'offline' ? 'gestoert' : 'ohne-rechte';
        return [
            { name: `start-${suffix}`, church },
            { name: `mediathek-${suffix}`, path: 'mediathek', church },
            { name: `steuerung-${suffix}`, path: 'steuerung', church },
            { name: `einstellungen-gruppen-${suffix}`, path: 'einstellungen/gruppen', church },
        ];
    }),
];

const VIEWS = [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'handy', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
];

interface Item { key: string; i: number; tag: string; type: string; label: string; near: boolean }

/** What can be used now – in the uppermost dialog if one is open – named so that the same control is recognised again. */
function items(page: Page, focus: string | undefined): Promise<Item[]> {
    return page.evaluate(({ near, base }) => {
        const selector = 'button,a[href],summary,select,input:not([type=file]),textarea,[role=menuitem],[role=option],[role=tab],[role=switch],[role=combobox]';
        document.querySelectorAll('[data-crawl]').forEach((e) => e.removeAttribute('data-crawl'));
        const visible = (e: Element) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 0;
        const dialogs = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(visible);
        // The list of a menu floats beside its dialog.
        const lists = dialogs.length ? [...document.querySelectorAll('[role=listbox]')] : [];
        const roots: ParentNode[] = [dialogs.at(-1) ?? document, ...lists];
        const all = [...new Set(roots.flatMap((r) => [...r.querySelectorAll<HTMLElement>(selector)]))];
        return all.flatMap((e, i) => {
            if (!visible(e) || (e as HTMLButtonElement).disabled) return [];
            const href = e.getAttribute('href') ?? '';
            // Out of the designer, or a button only the demo has.
            if ((href && !href.startsWith(base)) || e.getAttribute('target') === '_blank' || e.dataset.testid === 'reset-demo') return [];
            e.setAttribute('data-crawl', String(i));
            const label = (e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50);
            const id = e.dataset.testid ?? e.closest<HTMLElement>('[data-testid]')?.dataset.testid ?? '';
            const type = e.getAttribute('type') ?? '';
            const place = location.pathname.replace(/[0-9a-f-]{36}/, 'ID');
            return [{ key: [place, dialogs.length, id, e.tagName, type, label.replace(/\d+/g, '#')].join('|'), i, tag: e.tagName, type, label, near: !!near && !!e.closest(near) }];
        });
    }, { near: focus, base: BASE });
}

/** Faults one can see without knowing what the page is for. */
function inspect(page: Page, width: number): Promise<string[]> {
    return page.evaluate((viewWidth) => {
        const phone = viewWidth < 600;
        const out: string[] = [];
        const testid = (e: Element) => e.closest<HTMLElement>('[data-testid]')?.dataset.testid ?? '';
        const name = (e: Element) => `${e.tagName.toLowerCase()}[${testid(e)}] „${(e.getAttribute('aria-label') ?? (e as HTMLElement).innerText ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}“`;
        const wide = document.documentElement.scrollWidth;
        if (wide > viewWidth + 1) out.push(`Seite rollt seitlich: ${wide} statt ${viewWidth} px`);
        const text = document.body.innerText;
        const bad = /\b(undefined|NaN|Invalid Date)\b|\[object Object\]/.exec(text);
        if (bad) out.push(`Rohtext auf der Seite: ${text.slice(Math.max(0, bad.index - 30), bad.index + 40).replace(/\s+/g, ' ')}`);
        if (!document.querySelector('#app')?.childElementCount || document.querySelector('.isd-not-loaded')) out.push('Leere Seite');
        /** Whether a finger on this spot reaches the control – its hit area may be larger than its box (`::after`). */
        const reaches = (e: Element, x: number, y: number) => {
            const hit = document.elementFromPoint(x, y);
            return !!hit && (hit === e || e.contains(hit) || hit.closest('label')?.contains(e) === true);
        };
        const reachable = (e: Element) => {
            const b = e.getBoundingClientRect();
            const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
            // Covered or out of the window as a whole: not a question of size.
            if (!reaches(e, x, y)) return true;
            // On a time line the width is a length of time.
            return (b.width >= 24 || testid(e) === 'week-segment' || (reaches(e, x - 11, y) && reaches(e, x + 11, y))) && (b.height >= 24 || (reaches(e, x, y - 11) && reaches(e, x, y + 11)));
        };
        const shown = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter((d) => d.checkVisibility()).at(-1) ?? document;
        for (const e of shown.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,summary')) {
            const b = e.getBoundingClientRect();
            if (!b.width || !b.height || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
            const field = e as HTMLInputElement;
            const named = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title') || e.innerText?.trim() || field.labels?.length || e.querySelector('img[alt]:not([alt=""])') || field.placeholder;
            if (!named) out.push(`Ohne Namen (Screenreader): ${name(e)}`);
            if (b.bottom > 0 && b.top < innerHeight && (b.right > viewWidth + 2 || b.left < -2)) {
                let p = e.parentElement;
                while (p && getComputedStyle(p).overflowX === 'visible') p = p.parentElement;
                if (!p || p === document.documentElement || p === document.body) out.push(`Ragt aus dem Bild: ${name(e)}`);
            }
            // A link within a sentence is as high as its line.
            if (phone && e.tagName === 'BUTTON' && !field.disabled && testid(e) !== 'reset-demo' && !e.closest('p') && (b.width < 24 || b.height < 24) && !reachable(e)) {
                // It may only lie at the edge of what rolls: once more from the middle.
                e.scrollIntoView({ block: 'center' });
                if (!reachable(e)) out.push(`Tippfläche unter 24 px: ${name(e)}`);
            }
            if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden') out.push(`Text abgeschnitten: ${name(e)}`);
        }
        return out;
    }, width);
}

/** What lies over the middle of a control once it is scrolled into view; `null` if nothing or its own label does. */
function coveredBy(e: Element): string | null {
    e.scrollIntoView({ block: 'center', inline: 'center' });
    const b = e.getBoundingClientRect();
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    if (!b.width || !hit || hit === e || e.contains(hit) || hit.contains(e) || hit.closest('label')?.contains(e)) return null;
    const holder = hit.closest<HTMLElement>('[data-testid]');
    return `<${hit.tagName.toLowerCase()} class="${hit.className}"> in [${holder?.dataset.testid ?? ''}]`;
}

/** Numbers from 0 to n − 1 that look random but are the same for the same seed and area (mulberry32). */
function dice(seed: number, area: string): (n: number) => number {
    let state = [...area].reduce((sum, c) => Math.imul(sum, 31) + c.charCodeAt(0), Math.imul(seed, 7919)) >>> 0;
    return (n) => {
        state = (state + 0x6d2b79f5) >>> 0;
        let x = Math.imul(state ^ (state >>> 15), state | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return Math.floor((((x ^ (x >>> 14)) >>> 0) / 4_294_967_296) * n);
    };
}

/** A page that is just being left cannot be asked; every other error is one of this test and must not pass for "nothing found". */
function unlessLeaving(error: unknown): [] {
    if (/context was destroyed|navigat|Cannot find context/i.test(String(error))) return [];
    throw error;
}

const TEXTS = ['', 'Ä ö ß „Test“ <b>&', 'Sehr langer Text ohne Ende '.repeat(8)];
const NUMBERS = ['0', '-5', '99999', '7'];

for (const view of VIEWS) {
    test.describe(view.name, () => {
        test.use(view.use);
        for (const area of AREAS) {
            test(area.name, async ({ page, baseURL }) => {
                const width = view.use.viewport.width;
                const next = dice(SEED, `${view.name} ${area.name}`);

                const unknown = new Set<string>();
                const found = new Map<string, { count: number; steps: string[] }>();
                const steps: string[] = [];
                const report = (what: string) => {
                    const before = found.get(what);
                    if (before) before.count++;
                    else found.set(what, { count: 1, steps: steps.slice(-8) });
                };
                page.on('pageerror', (e) => {
                    const at = (e.stack ?? '').split('\n').find((l) => l.includes('/src/'))?.trim().replace(/https?:\/\/[^/]+/, '').replace(/\?t=\d+/, '');
                    report(`Ausnahme: ${e.message.split('\n')[0]}${at ? ` @ ${at}` : ''}`);
                });
                page.on('console', (m) => {
                    if (m.text().includes('[Vue warn]')) report(`Vue: ${m.text().split('\n')[0]!.slice(0, 200)}`);
                    else if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) report(`console.error: ${m.text().slice(0, 200)}`);
                });
                page.on('dialog', (d) => void d.accept().catch(() => undefined));
                page.on('popup', (p) => void p.close().catch(() => undefined));

                const church = area.church ?? 'normal';
                const state: { church: Church } = { church };
                await answerChurch(page, new URL(baseURL!).origin, state, (path) => unknown.add(path));
                await settle(page);
                await area.seed?.(page);

                let entered = 0;
                const enter = async () => {
                    steps.length = 0;
                    steps.push('Seite geöffnet');
                    state.church = church;
                    await page.goto(`./${area.path ?? ''}`);
                    // After some clicking the way in may be gone (the last presentation deleted): the first time it must work.
                    await area.enter?.(page).catch((e: unknown) => {
                        if (!entered) throw e;
                    });
                    entered++;
                    if (area.breaksDown) state.church = 'offline';
                    await page.waitForTimeout(500);
                };
                /** Only what still stands after a moment counts – a page on its way is no fault. */
                const look = async () => {
                    const all = await inspect(page, width).catch(unlessLeaving);
                    all.filter((x) => found.has(x)).forEach(report);
                    const first = all.filter((x) => !found.has(x));
                    if (!first.length) return;
                    await page.waitForTimeout(350);
                    const again = new Set(await inspect(page, width).catch(unlessLeaving));
                    first.filter((x) => again.has(x)).forEach(report);
                };

                let clicks = 0;
                let finished = false;
                const heavy = () => [...found].filter(([what]) => HEAVY.test(what)).map(([what, f]) => ({ what, steps: f.steps }));
                try {
                    await enter();
                    await look();
                    const home = new URL(page.url()).pathname;
                    const done = new Set<string>();
                    const end = Date.now() + BUDGET_MS;
                    let idle = 0;
                    let restarts = 0;
                    while (Date.now() < end && restarts < 4) {
                        // One page per test: a link away is followed, looked at and left again.
                        if (new URL(page.url()).pathname !== home) {
                            await page.waitForTimeout(300);
                            await look();
                            await enter();
                            continue;
                        }
                        const open = (await items(page, area.focus).catch(unlessLeaving)).filter((x) => !done.has(x.key));
                        if (!open.length) {
                            await page.keyboard.press('Escape');
                            await page.waitForTimeout(150);
                            if (++idle > 2) {
                                idle = 0;
                                restarts++;
                                await enter();
                            }
                            continue;
                        }
                        idle = 0;
                        const near = open.filter((x) => x.near);
                        const pool = near.length && next(10) < 8 ? near : open;
                        const item = pool[next(pool.length)]!;
                        done.add(item.key);
                        const id = item.key.split('|')[2];
                        steps.push(`${item.tag.toLowerCase()}${item.type ? `:${item.type}` : ''} „${item.label}“ (${id})`);
                        const target = page.locator(`[data-crawl="${item.i}"]`).first();
                        try {
                            if (item.type === 'range' || item.type === 'color') continue;
                            if (item.tag === 'SELECT') await target.selectOption({ index: next(3) }, { timeout: 1500 });
                            else if (item.tag === 'TEXTAREA' || (item.tag === 'INPUT' && !['checkbox', 'radio', 'button'].includes(item.type))) {
                                const values = item.type === 'number' ? NUMBERS : item.type === 'time' ? ['23:59'] : item.type === 'date' ? ['2026-12-31'] : TEXTS;
                                // The press comes first, as with a finger: it closes a list that is still open.
                                await target.click({ timeout: 1500 });
                                await target.fill(values[next(values.length)]!, { timeout: 1500 });
                                await target.press('Tab', { timeout: 1500 });
                            } else await target.click({ timeout: 1500 });
                        } catch (e) {
                            if (!/intercepts pointer events/.test(String(e))) continue;
                            // An open menu or the backdrop of a dialog covers on purpose; a field may be hidden under its own label (tiles, switches).
                            await page.keyboard.press('Escape');
                            await page.waitForTimeout(200);
                            // With a limit: Escape may have closed what the control stood in.
                            const by = await target.evaluate(coveredBy, undefined, { timeout: 500 }).catch(() => null);
                            if (by) report(`Verdeckt, nicht klickbar: „${item.label}“ (${id}) durch ${by}`);
                            else await target.evaluate((el) => (el as HTMLElement).click(), undefined, { timeout: 500 }).catch(() => undefined);
                        }
                        clicks++;
                        await page.waitForTimeout(100);
                        const asked = Date.now();
                        await page.evaluate(() => undefined).catch(unlessLeaving);
                        if (Date.now() - asked > HANGS_MS) report('Reagiert über 2 s nicht');
                        await look();
                    }
                    finished = true;
                } finally {
                    // Also when it broke off: what it found until then belongs in the report.
                    const result: AreaResult = { view: view.name, area: area.name, seed: SEED, clicks, finished, last: finished ? [] : steps.slice(-8), unknown: [...unknown], findings: [...found].map(([what, f]) => ({ what, ...f })) };
                    fs.mkdirSync(OUT, { recursive: true });
                    fs.writeFileSync(`${OUT}/${view.name}-${area.name}.json`, JSON.stringify(result, null, 1));
                }
                expect(heavy()).toEqual([]);
                if (!area.still) expect(clicks, 'nichts zum Anklicken gefunden').toBeGreaterThan(0);
            });
        }
    });
}
