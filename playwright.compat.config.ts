import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/compatibility",
  outputDir: "test-results/compatibility",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report/compatibility", open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3000",
    colorScheme: "light",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Deliberately uses an already running production server; no deployment or rebuild.
  projects: [
    { name: "firefox-desktop", use: { browserName: "firefox", viewport: { width: 1440, height: 900 } } },
    { name: "firefox-narrow", use: { browserName: "firefox", viewport: { width: 360, height: 800 } } },
    { name: "webkit-desktop", use: { browserName: "webkit", viewport: { width: 1440, height: 900 } } },
    { name: "webkit-mobile", use: { browserName: "webkit", viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } },
  ],
});
