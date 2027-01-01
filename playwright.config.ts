import { defineConfig, devices } from '@playwright/test';
import crawl from './playwright.crawl.config';

// The e2e tests (LocalTests.md) in the made-up church of the click test: side by side and without an instance, so they cannot run into its
// limit of requests (G16, Plan.md 161 G). What needs the real ChurchTools carries `@instanz` and runs by `playwright.instanz.config.ts`.
export default defineConfig({
    ...crawl,
    testDir: 'e2e',
    testMatch: '*.spec.ts',
    grepInvert: /@instanz/,
    globalSetup: undefined,
    outputDir: 'test-results/e2e',
    timeout: 45_000,
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    ],
});
