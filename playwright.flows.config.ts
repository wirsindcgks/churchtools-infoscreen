import { defineConfig } from '@playwright/test';
import crawl from './playwright.crawl.config';

// The fixed paths of a pull request (e2e/flows, LocalTests.md): the made-up church and the server of the click test, without its report.
export default defineConfig({
    ...crawl,
    testDir: 'e2e/flows',
    testMatch: 'flows.ts',
    globalSetup: undefined,
    outputDir: 'test-results/flows',
    timeout: 60_000,
    // The dev server of a fresh runner translates every file for the first time.
    expect: { timeout: process.env.CI ? 15_000 : 5000 },
    use: { ...crawl.use, trace: 'retain-on-failure' },
    // A runner under load may be slow once; a path that is broken fails twice.
    retries: process.env.CI ? 1 : 0,
});
