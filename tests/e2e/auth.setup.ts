import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test as setup } from "@playwright/test";
import { STORAGE_STATE } from "./paths";

/**
 * e2e authentication setup (Playwright "setup project").
 *
 * Performs the REAL super-admin login through the form (`loginAction` →
 * `checkEnvAdmin` → `mkd_session` cookie) and saves the `storageState` for
 * the protected-route specs to reuse. Without it, `/dashboard`,
 * `/products`, `/logistics/linx` etc. redirect to `/login` (auth gating of
 * 2026-07-01) and the golden-path tests fail.
 *
 * Credentials come from the `.env` (same path as the dev server's
 * super-admin); the test process reads the file directly because the
 * Playwright runner does not load `.env` on its own.
 */

function envVar(key: string): string {
  const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  const match = raw.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!match?.[1])
    throw new Error(`${key} missing in .env — required for the e2e login`);
  return match[1].trim().replace(/^["']|["']$/g, "");
}

setup("authenticates as super-admin", async ({ page }) => {
  const email = envVar("MKD_ADMIN_EMAIL");
  const password = envVar("MKD_ADMIN_PASSWORD");

  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /^Entrar$/ }).click();
  // Super-admin success redirects to /dashboard (login/actions.ts).
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });

  mkdirSync(dirname(STORAGE_STATE), { recursive: true });
  await page.context().storageState({ path: STORAGE_STATE });
});
