import { createHmac } from "node:crypto";
import { requireEnv } from "@/lib/env";
import { type OAuthToken, oauthTokenSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * Shopee OAuth — refresh + env bootstrap.
 *
 * Pattern:
 *  1. Reads the `data/state/shopee-token.yaml` sidecar (written by the OAuth callback).
 *  2. If absent, bootstraps from the `SHOPEE_REFRESH_TOKEN/ACCESS_TOKEN/EXPIRES_AT` envs.
 *  3. If < 5 min from expiry, calls `/api/v2/auth/access_token/get` and updates the sidecar.
 *  4. A simple in-memory lock (single-instance) prevents parallel refreshes.
 *
 * Attention: the refresh_token rotates on every use — always persist the
 * returned one. On a cold start without persistence, the env bootstrap is
 * the safeguard.
 */

const SIDECAR_PATH = "shopee-token.yaml";
const REFRESH_BUFFER_MS = 5 * 60 * 1000; // 5 min

let inflight: Promise<OAuthToken> | null = null;

interface RefreshResponse {
  access_token?: string;
  refresh_token?: string;
  expire_in?: number;
  error?: string;
  message?: string;
}

function getHost(): string {
  return process.env.SHOPEE_HOST || "https://partner.shopeemobile.com";
}

function getShopId(): string {
  return requireEnv("SHOPEE_SHOP_ID");
}

function getPartner(): { id: string; key: string } {
  return {
    id: requireEnv("SHOPEE_PARTNER_ID"),
    key: requireEnv("SHOPEE_PARTNER_KEY"),
  };
}

/**
 * Loads the token persisted in the sidecar OR bootstraps from the envs.
 * Throws if neither the sidecar nor the envs are available.
 *
 * A2: does NOT write the bootstrap to the sidecar here — only
 * `ensureFreshToken` persists, and only AFTER a successful refresh. That way
 * a dead bootstrap never "poisons" the sidecar and blocks re-reading an
 * updated `.env`.
 *
 * A6: honours the `disconnected` sentinel written by a manual disconnect
 * before bootstrapping from the env (otherwise it would reconnect on its own).
 */
async function loadCurrentToken(): Promise<OAuthToken> {
  const persisted = await readYaml(SIDECAR_PATH, oauthTokenSchema).catch(
    () => null,
  );

  if (persisted?.extra?.disconnected === "true") {
    throw new Error(
      "Shopee desconectado pelo usuário. Reconecte em /settings/integrations.",
    );
  }

  const envAccess = process.env.SHOPEE_ACCESS_TOKEN;
  const envRefresh = process.env.SHOPEE_REFRESH_TOKEN;
  const envExpiresAt = process.env.SHOPEE_ACCESS_TOKEN_EXPIRES_AT
    ? new Date(process.env.SHOPEE_ACCESS_TOKEN_EXPIRES_AT).getTime()
    : undefined;

  if (persisted?.access_token && persisted.refresh_token) {
    const sidecarExpired = (persisted.expires_at ?? 0) < Date.now();
    const envIsNewer = Boolean(
      envRefresh && envRefresh !== persisted.refresh_token,
    );
    // Only falls back to the env bootstrap when the sidecar is expired AND
    // the operator put a different (newer) refresh_token in the `.env`
    // (recovery from the A1/A2 failure mode). Otherwise, the sidecar rules.
    if (!(sidecarExpired && envIsNewer)) return persisted;
  }

  if (!envAccess || !envRefresh) {
    throw new Error(
      "Shopee não configurado: rode OAuth (`/api/integrations/shopee/connect`) ou defina `SHOPEE_REFRESH_TOKEN` no .env.",
    );
  }
  return {
    access_token: envAccess,
    refresh_token: envRefresh,
    expires_at: envExpiresAt,
    extra: { shop_id: process.env.SHOPEE_SHOP_ID || "" },
  };
}

async function callRefresh(refreshToken: string): Promise<RefreshResponse> {
  const path = "/api/v2/auth/access_token/get";
  const ts = Math.floor(Date.now() / 1000);
  const { id, key } = getPartner();
  const sign = createHmac("sha256", key)
    .update(`${id}${path}${ts}`)
    .digest("hex");

  const params = new URLSearchParams({
    partner_id: id,
    timestamp: String(ts),
    sign,
  });
  const res = await fetch(`${getHost()}${path}?${params.toString()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      shop_id: Number(getShopId()),
      partner_id: Number(id),
      refresh_token: refreshToken,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopee refresh ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as RefreshResponse;
}

/**
 * Guarantees a fresh token (refresh when < 5 min remain). Persists the new
 * one in the sidecar. Always use before authenticated calls.
 */
export async function ensureFreshToken(): Promise<OAuthToken> {
  if (inflight) return inflight;
  inflight = (async () => {
    const current = await loadCurrentToken();
    const now = Date.now();
    const expiresAt = current.expires_at ?? 0;
    if (expiresAt > now + REFRESH_BUFFER_MS) return current;

    const refreshed = await callRefresh(current.refresh_token!);
    if (!refreshed.access_token) {
      throw new Error(
        refreshed.message ||
          refreshed.error ||
          "Shopee refresh sem access_token",
      );
    }
    const next: OAuthToken = {
      access_token: refreshed.access_token,
      refresh_token: refreshed.refresh_token ?? current.refresh_token,
      expires_at: refreshed.expire_in
        ? Date.now() + refreshed.expire_in * 1000
        : undefined,
      extra: current.extra,
    };
    await writeYaml(SIDECAR_PATH, next, oauthTokenSchema);
    return next;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

/**
 * Helper: assina request shop-scoped (autenticado).
 * Returns URLSearchParams ready to append to `${host}${path}?...`.
 */
export function buildShopSignedQuery(
  path: string,
  accessToken: string,
  shopId: string,
  timestamp?: number,
): URLSearchParams {
  const { id, key } = getPartner();
  const ts = timestamp ?? Math.floor(Date.now() / 1000);
  const baseString = `${id}${path}${ts}${accessToken}${shopId}`;
  const sign = createHmac("sha256", key).update(baseString).digest("hex");
  const params = new URLSearchParams();
  params.set("partner_id", id);
  params.set("timestamp", String(ts));
  params.set("sign", sign);
  params.set("access_token", accessToken);
  params.set("shop_id", shopId);
  return params;
}

/**
 * Helper: signs a public request (no access_token).
 */
export function buildPublicSignedQuery(
  path: string,
  timestamp?: number,
): URLSearchParams {
  const { id, key } = getPartner();
  const ts = timestamp ?? Math.floor(Date.now() / 1000);
  const sign = createHmac("sha256", key)
    .update(`${id}${path}${ts}`)
    .digest("hex");
  const params = new URLSearchParams();
  params.set("partner_id", id);
  params.set("timestamp", String(ts));
  params.set("sign", sign);
  return params;
}
