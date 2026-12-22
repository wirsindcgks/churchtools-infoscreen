import { defineConfig, devices } from '@playwright/test';

// The click test (e2e/crawl, LocalTests.md): on a port of its own and without an instance – the empty values win over the .env,
// so the dev server has no proxy, and everything ChurchTools would answer is made up in the browser.
const PORT = 5199;
const BASE = `http://localhost:${PORT}/ccm/infoscreen-designer/`;

export default defineConfig({
    testDir: 'e2e/crawl',
    testMatch: 'crawl.ts',
    globalSetup: './e2e/crawl/report.ts',
    outputDir: 'crawl-results/playwright',
    // Every test has its own browser store, nothing is shared.
    fullyParallel: true,
    // A forgotten `test.only` would leave the night green with a single area.
    forbidOnly: !!process.env.CI,
    workers: process.env.CI ? 2 : 6,
    reporter: 'line',
    timeout: Number(process.env.CRAWL_MS ?? 20_000) + 60_000,
    use: {
        ...devices['Desktop Chrome'],
        baseURL: BASE,
        storageState: { cookies: [], origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: 'infoscreen-designer:intro-seen', value: '1' }] }] },
    },
    webServer: {
        command: `npm run dev -- --port ${PORT} --strictPort`,
        url: BASE,
        reuseExistingServer: false,
        // Vite repeats the browser's warnings there; what counts stands in the report.
        stderr: 'ignore',
        env: { CT_BASE_URL: '', CT_LOGIN_TOKEN: '', VITE_USE_MODULE: '' },
    },
});
