import { defineConfig, devices } from "@playwright/test";

// The other engines: WebKit (Safari, and every browser on iOS), Firefox, and Chrome on a phone-sized
// screen. The main suites run only desktop Chromium. CI installs these browsers; the authoring
// sandbox cannot download them, so locally only the Chromium project runs.
export default defineConfig({
  testDir: "./e2e",
  testMatch: ["cross-browser.spec.ts"],
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-cross-browser" }]],
  use: { baseURL: "http://localhost:3101", actionTimeout: 20_000, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    { command: "node node_modules/vite/bin/vite.js dev --port 3101 --mode content-preview", url: "http://localhost:3101/admin/preview/curricula/", timeout: 180_000, reuseExistingServer: false,
      env: { CLOUDFLARE_ENV: "e2e", CLERK_PUBLISHABLE_KEY: "", CLERK_SECRET_KEY: "" } },
  ],
  projects: [
    { name: "mobile-safari", use: { ...devices["iPhone 15"] } },
    { name: "tablet-safari", use: { ...devices["iPad Pro 11"] } },
    { name: "desktop-firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
  ],
});
