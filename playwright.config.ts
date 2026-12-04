import { defineConfig, devices } from '@playwright/test';

/**
 * Browser smoke tests. They never call GitHub: they use the sample cities and
 * an invalid username (rejected before any request is made).
 *
 * Runs against BASE_URL if set, otherwise starts `yarn dev` on port 3200.
 * Set PW_CHANNEL=chrome to use an installed Chrome instead of Playwright's Chromium.
 */
const baseURL = process.env.BASE_URL ?? 'http://localhost:3200';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    ...devices['Desktop Chrome'],
    channel: process.env.PW_CHANNEL,
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : { command: 'yarn dev --port 3200', url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
