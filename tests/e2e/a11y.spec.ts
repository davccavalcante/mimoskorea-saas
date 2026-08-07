import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { STORAGE_STATE } from "./paths";

/**
 * A11y audit — sweeps the key routes and fails on `serious` or `critical`
 * severity violations (WCAG 2.1 AA approximation).
 *
 * Setup: `npm install` (`@axe-core/playwright` is already in devDependencies).
 * Run: `npx playwright test tests/e2e/a11y.spec.ts`.
 *
 * Protected routes reuse the storageState from `auth.setup.ts` — without it
 * the auth gating (2026-07-01) redirects to /login and axe would audit the
 * login screen instead of the real page.
 *
 * Convention: WCAG-A + WCAG-AA tags. We exclude rules notoriously noisy in
 * SaaS (color-contrast on custom badges — checked in design review).
 */

async function auditRoute(page: Page, route: string): Promise<void> {
  await page.goto(route);
  // Waits for the main content to load (about 1s of suspense + fetches).
  await page.waitForLoadState("networkidle").catch(() => {});

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .disableRules(["color-contrast"]) // checked in design review
    .analyze();

  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  if (blocking.length > 0) {
    console.error(
      `[a11y ${route}] ${blocking.length} violations:\n` +
        blocking
          .map(
            (v) =>
              `  - ${v.id} (${v.impact}): ${v.description}\n` +
              v.nodes
                .slice(0, 3)
                .map(
                  (n) =>
                    `      ${n.target.join(" ")} :: ${n.html.slice(0, 120)}`,
                )
                .join("\n"),
          )
          .join("\n"),
    );
  }
  expect(blocking, `A11y violations at ${route}`).toHaveLength(0);
}

const PROTECTED_ROUTES = [
  "/dashboard",
  "/products",
  "/sales/orders",
  "/sales/wordpress",
  "/sales/mercadolivre",
  "/marketing",
  "/finance",
  "/logistics/linx",
  "/settings/integrations",
  "/settings/automations",
];

test.describe("authenticated routes", () => {
  test.use({ storageState: STORAGE_STATE });

  for (const route of PROTECTED_ROUTES) {
    test(`a11y: ${route} has no serious/critical violations`, async ({
      page,
    }) => {
      await auditRoute(page, route);
    });
  }
});

// Public route — no storageState, audits the actual login screen.
test("a11y: /login has no serious/critical violations", async ({ page }) => {
  await auditRoute(page, "/login");
});
