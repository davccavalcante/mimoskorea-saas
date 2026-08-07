import { requireEnv } from "@/lib/env";
import { type MetaToken, metaTokenSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * Facebook Login OAuth flow to obtain a user access_token with `ads_read`.
 *
 * 1. `buildAuthorizeUrl()`: the admin opens this URL and authorizes the app.
 * 2. Facebook redirects to `META_REDIRECT_URL` with `?code=...`.
 * 3. `exchangeCode(code)` exchanges it for a short-lived token (1h).
 * 4. `extendToken(short)` exchanges it for a long-lived token (~60d).
 * 5. Persisted in `data/state/meta-token.yaml`.
 *
 * Long-lived tokens expire in ~60 days; re-extend before that.
 *
 * Docs: https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
 */

const TOKEN_PATH = "meta-token.yaml";
const GRAPH_BASE = "https://graph.facebook.com/v21.0";
// `read_insights` is deprecated (legacy Pages Insights). `ads_read` covers
// the Marketing API's `/{campaign}/insights`.
const SCOPE = "ads_read,ads_management,business_management";

export function buildAuthorizeUrl(state: string): string {
  const appId = requireEnv("META_APP_ID");
  const redirect = requireEnv("META_REDIRECT_URL");
  const params = new URLSearchParams();
  params.set("client_id", appId);
  params.set("redirect_uri", redirect);
  params.set("scope", SCOPE);
  params.set("response_type", "code");
  params.set("state", state);
  return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
}

export async function exchangeCode(code: string): Promise<MetaToken> {
  const appId = requireEnv("META_APP_ID");
  const appSecret = requireEnv("META_APP_SECRET");
  const redirect = requireEnv("META_REDIRECT_URL");
  const params = new URLSearchParams();
  params.set("client_id", appId);
  params.set("client_secret", appSecret);
  params.set("redirect_uri", redirect);
  params.set("code", code);

  const res = await fetch(
    `${GRAPH_BASE}/oauth/access_token?${params.toString()}`,
    {
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Meta OAuth exchange ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    access_token: string;
    token_type?: string;
    expires_in?: number;
  };
  const long = await extendToken(data.access_token);
  await persistToken(long);
  return long;
}

export async function extendToken(shortToken: string): Promise<MetaToken> {
  const appId = requireEnv("META_APP_ID");
  const appSecret = requireEnv("META_APP_SECRET");
  const params = new URLSearchParams();
  params.set("grant_type", "fb_exchange_token");
  params.set("client_id", appId);
  params.set("client_secret", appSecret);
  params.set("fb_exchange_token", shortToken);

  const res = await fetch(
    `${GRAPH_BASE}/oauth/access_token?${params.toString()}`,
    {
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Meta OAuth extend ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    access_token: string;
    token_type?: string;
    expires_in?: number;
  };
  return {
    access_token: data.access_token,
    token_type: data.token_type,
    expires_at: data.expires_in
      ? Date.now() + data.expires_in * 1000
      : undefined,
    scope: SCOPE,
  };
}

export async function readPersistedToken(): Promise<MetaToken | null> {
  return readYaml(TOKEN_PATH, metaTokenSchema);
}

export async function persistToken(token: MetaToken): Promise<void> {
  await writeYaml(TOKEN_PATH, token, metaTokenSchema);
}

/**
 * Resolves the access_token to use in Marketing API calls.
 * Order:
 *  1. Token persisted in meta-token.yaml (full OAuth).
 *  2. META_ACCESS_TOKEN env (manual system user).
 *  3. App token derived from META_APP_ID|META_APP_SECRET (limited, only for
 *     public endpoints — does NOT work for `/insights`).
 *  4. META_CLIENT_TOKEN env (last fallback, rarely usable for ads).
 *
 * Throws if none is available.
 */
export async function resolveAccessToken(): Promise<{
  token: string;
  source: string;
}> {
  const persisted = await readPersistedToken().catch(() => null);
  // An EXPIRED sidecar must not veto the fallbacks (same pattern as
  // Shopee's A2 bug: a dead sidecar re-read forever). With expires_at in
  // the past, it skips to META_ACCESS_TOKEN (system user, never expires) and the rest.
  const persistedValid =
    persisted?.access_token &&
    (persisted.expires_at === undefined ||
      persisted.expires_at === null ||
      persisted.expires_at > Date.now());
  if (persistedValid)
    return { token: persisted.access_token, source: "oauth-yaml" };

  const sys = process.env.META_ACCESS_TOKEN;
  if (sys) return { token: sys, source: "system-user" };

  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (appId && appSecret) {
    return { token: `${appId}|${appSecret}`, source: "app-token" };
  }

  const client = process.env.META_CLIENT_TOKEN;
  if (client) return { token: client, source: "client-token" };

  throw new Error(
    "Nenhum token Meta disponível. Configure OAuth via /settings/integrations ou defina META_ACCESS_TOKEN.",
  );
}
