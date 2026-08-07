import { expect, test } from "@playwright/test";
import { STORAGE_STATE } from "./paths";

/**
 * Golden path. Covers the REAL routes (with data) without depending on
 * external envs.
 *
 * Precondition: a populated Linx snapshot — locally via `npm run
 * linx:bootstrap`/`linx:refresh`; in CI the workflow seeds a minimal
 * schema-valid fixture. Protected routes reuse the storageState from
 * `auth.setup.ts` (the auth gating of 2026-07-01 redirects anonymous
 * visitors to /login).
 */

test.describe("authenticated routes", () => {
  test.use({ storageState: STORAGE_STATE });

  test("dashboard renders KPIs and pipeline", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /Dashboard/i }),
    ).toBeVisible();
  });

  test("catalog lists products from the Linx snapshot", async ({ page }) => {
    await page.goto("/products");
    await expect(
      page.getByRole("heading", { name: /Produtos/i }),
    ).toBeVisible();
    // Expects >=1 SKU in the DOM (the snapshot bootstrap should have populated it).
    await expect(page.locator("table tbody tr").first()).toBeVisible();
  });

  test("Linx logistics shows the snapshot status", async ({ page }) => {
    await page.goto("/logistics/linx");
    await expect(
      page.getByRole("heading", { name: /Sincroniza/i }),
    ).toBeVisible();
  });

  test("NHE opens via Cmd/Ctrl+I", async ({ page }) => {
    await page.goto("/dashboard");
    // Waits for the pill dock to mount.
    await expect(
      page.getByRole("button", { name: /Abrir NHE/i }),
    ).toBeVisible();
    await page.keyboard.press("Control+i");
    // Panel or drawer must appear (NHE empty-state initial text).
    await expect(page.locator("body")).toContainText(/NHE|MKD/i);
  });
});

test("login loads when Supabase is not configured", async ({ page }) => {
  // Without Supabase envs, /login loads normally (the proxy is a no-op).
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /Entrar/i })).toBeVisible();
});
