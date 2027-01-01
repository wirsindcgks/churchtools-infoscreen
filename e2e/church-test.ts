import { test as base, type BrowserContext } from '@playwright/test';
import { answerChurch } from './crawl/church';

/**
 * `test` in the made-up church (Plan.md 161 G): every answer of ChurchTools comes from `fake-church.ts`, none from the instance. For all that
 * checks the designer itself – these run side by side and cannot run into the limit of requests (G16). What needs the real ChurchTools
 * (uploads, rights, its data) carries `{ tag: '@instanz' }` and runs in the projects with the instance, unanswered.
 */
export const test = base.extend<{ church: void }>({
    church: [
        async ({ context, baseURL }, use, info) => {
            if (!info.tags.includes('@instanz')) await inChurch(context, baseURL!);
            await use();
        },
        { auto: true },
    ],
});
/** For a context the test opens itself (`browser.newContext`). */
export async function inChurch(context: BrowserContext, baseURL: string): Promise<void> {
    await answerChurch(context, new URL(baseURL).origin, { church: 'normal' }, () => undefined);
}
export { expect } from '@playwright/test';
