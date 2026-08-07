import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config — the MKD SaaS golden path.
 *
 * Setup: `npm install -D @playwright/test && npx playwright install chromium`
 * Run:   `npx playwright test`
 *
 * BaseURL controlled by env: `PLAYWRIGHT_BASE_URL` (the e2e workflow serves
 * a production build on :3000, the default here).
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI ? { workers: 2 } : {}),
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    // Runs first and produces the authenticated storageState (auth.setup.ts).
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  ...(process.env.CI
    ? {}
    : {
        webServer: {
          command: "npm run dev",
          url: "http://localhost:3000",
          reuseExistingServer: true,
          timeout: 120_000,
        },
      }),
});
