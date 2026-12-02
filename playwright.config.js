import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://127.0.0.1:4174/conference-trail/',
    // Use a clean, temporary Chrome profile, never the player's browser session.
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }
  ],
  webServer: { command: 'node e2e/server.js', url: 'http://127.0.0.1:4174/conference-trail/', reuseExistingServer: false },
  reporter: 'list'
});
