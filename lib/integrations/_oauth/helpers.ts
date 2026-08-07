import { randomBytes } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { BASE_PATH } from "@/lib/base-path";
import { recordActivity } from "@/lib/state/activity";
import {
  type IntegrationsFile,
  integrationsFileSchema,
  type OAuthToken,
  oauthTokenSchema,
} from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * Helpers shared by the OAuth callbacks of all channels.
 *
 * Each channel has 3 routes: connect (generates the state cookie + redirect),
 * callback (validates state + persists), disconnect (forgets locally).
 *
 * X Ads is OAuth 1.0a — it does not use these helpers (fixed keys in the `.env`).
 */

/**
 * The application's public base: `protocol://host` + basePath.
 *
 * Every call-site concatenates an internal path (`/api/integrations/...`,
 * `/settings/integrations`), so the basePath must be embedded here — in
 * production the app lives under `https://mimoskorea.com.br/saas` and a
 * `redirect_uri` without the prefix would point outside the SaaS.
 *
 * Behind Nginx, host and protocol come from `x-forwarded-host`/`x-forwarded-proto`.
 */
export function getPublicOrigin(req: Request): string {
  const fwdHost = req.headers.get("x-forwarded-host");
  const fwdProto = req.headers.get("x-forwarded-proto");
  const host = fwdHost ?? req.headers.get("host");
  if (host) {
    const proto = fwdProto ?? (host.includes("localhost") ? "http" : "https");
    return `${proto}://${host}${BASE_PATH}`;
  }
  return `${new URL(req.url).origin}${BASE_PATH}`;
}

export function startOAuth(args: {
  authorizeUrl: string;
  cookieName: string;
}): Response {
  const state = randomBytes(16).toString("hex");
  const sep = args.authorizeUrl.includes("?") ? "&" : "?";
  const fullUrl = `${args.authorizeUrl}${sep}state=${state}`;
  const res = NextResponse.redirect(fullUrl);
  res.cookies.set(args.cookieName, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}

export function readStateCookie(
  req: Request,
  cookieName: string,
): string | undefined {
  return req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${cookieName}=`))
    ?.split("=")[1];
}

export async function persistChannelToken(
  channel: keyof IntegrationsFile,
  sidecarPath: string,
  token: OAuthToken,
): Promise<void> {
  await writeYaml(sidecarPath, token, oauthTokenSchema);
  const current =
    (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
  current[channel] = {
    status: "connected",
    last_synced_at: new Date().toISOString(),
    last_error: null,
    row_count: null,
  };
  await writeYaml("integrations.yaml", current, integrationsFileSchema);
  revalidateTag("integrations", "minutes");
}

export async function clearChannelToken(
  channel: keyof IntegrationsFile,
  sidecarPath: string,
): Promise<void> {
  // `disconnected: 'true'` (A6): sentinel so the env bootstrap (e.g.
  // Shopee) does not reconnect on its own after a manual disconnect. The
  // OAuth callback reconnection overwrites the sidecar without the sentinel.
  await writeYaml(
    sidecarPath,
    { access_token: "", extra: { disconnected: "true" } },
    oauthTokenSchema,
  );
  const current =
    (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
  current[channel] = {
    status: "disconnected",
    last_synced_at: new Date().toISOString(),
    last_error: null,
    row_count: null,
  };
  await writeYaml("integrations.yaml", current, integrationsFileSchema);
  revalidateTag("integrations", "minutes");
}

export async function readChannelToken(
  sidecarPath: string,
): Promise<OAuthToken | null> {
  const data = await readYaml(sidecarPath, oauthTokenSchema).catch(() => null);
  if (!data?.access_token) return null;
  return data;
}

export function backToSettings(req: Request, qs: string): Response {
  return NextResponse.redirect(
    `${getPublicOrigin(req)}/settings/integrations?${qs}`,
  );
}

export async function logIntegrationEvent(
  channel: string,
  ok: boolean,
  detail: string,
): Promise<void> {
  await recordActivity({
    kind: ok ? "integration.refresh" : "integration.error",
    target: channel,
    detail: detail.slice(0, 200),
  }).catch(() => {});
}
