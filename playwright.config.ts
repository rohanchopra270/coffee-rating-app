import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Chromium is preinstalled at PLAYWRIGHT_BROWSERS_PATH in some sandboxes,
// where its build number may not match the one this @playwright/test
// expects. Point at the existing binary when it's there rather than
// downloading a second copy; fall back to Playwright's own resolution
// (normal local/CI machines) when it isn't.
const preinstalledChromium = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const executablePath = existsSync(preinstalledChromium) ? preinstalledChromium : undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    // Must be `localhost`, not `127.0.0.1`: the Next dev server's
    // cross-origin protection treats them as different origins and answers
    // 403 to asset requests carrying an unexpected Origin header. That fails
    // silently — the HTML renders, a few JS chunks don't load, and hydration
    // never completes, so every interaction test times out.
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          executablePath,
          // Everything under test is on 127.0.0.1. In sandboxes with an
          // egress proxy configured via env vars, Chromium otherwise routes
          // some requests through it and they come back 403, which shows up
          // as JS chunks silently failing and hydration never completing.
          args: ["--no-proxy-server"],
        },
      },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 3100",
    url: "http://localhost:3100/login",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
