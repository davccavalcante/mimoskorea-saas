"use server";

import { revalidatePath } from "next/cache";

import { withBasePath } from "@/lib/base-path";

/**
 * Server Action that triggers the Linx snapshot refresh via the Route Handler.
 *
 * The Route Handler itself is the testable unit (POST /api/linx/refresh);
 * the action is just a UI button that calls it and revalidates the page.
 */
export async function refreshLinxAction() {
  const headers = await import("next/headers").then((m) => m.headers());
  const host = headers.get("host");
  const proto = headers.get("x-forwarded-proto") ?? "http";
  // Hand-built absolute URL: needs the explicit basePath (`/saas` in prod).
  const url = `${proto}://${host}${withBasePath("/api/linx/refresh")}`;

  // The self-fetch does NOT propagate cookies by itself and the route
  // requires a session (requireApiSession, gated 2026-07-01); without
  // forwarding the cookie the button returns 401 "unauthorized"
  // (regression fixed on 2026-07-11).
  const cookie = headers.get("cookie") ?? "";
  const res = await fetch(url, {
    method: "POST",
    cache: "no-store",
    headers: { cookie },
  });
  const body = await res.json().catch(() => ({}));
  revalidatePath("/logistics/linx");
  if (!res.ok) {
    throw new Error(`Refresh falhou: ${body?.error ?? res.statusText}`);
  }
}
