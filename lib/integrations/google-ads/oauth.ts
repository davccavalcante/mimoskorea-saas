import { z } from "zod";
import { requireEnv } from "@/lib/env";
import { readChannelToken } from "@/lib/integrations/_oauth/helpers";

/**
 * OAuth 2.0 refresh do Google Ads.
 *
 * Token chain:
 *  1. `data/state/google-ads-token.yaml` (gerado via `/api/integrations/google-ads/callback`).
 *  2. `GOOGLE_ADS_REFRESH_TOKEN` env (refresh manual via OAuth Playground).
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SIDECAR = "google-ads-token.yaml";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}
let cached: CachedToken | null = null;

const responseSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
});

async function resolveRefreshToken(): Promise<string> {
  const persisted = await readChannelToken(SIDECAR);
  if (persisted?.refresh_token) return persisted.refresh_token;
  return requireEnv("GOOGLE_ADS_REFRESH_TOKEN");
}

export async function getAccessToken(): Promise<string> {
  if (cached && cached.expiresAt - 60_000 > Date.now())
    return cached.accessToken;
  const body = new URLSearchParams();
  body.set("grant_type", "refresh_token");
  body.set("client_id", requireEnv("GOOGLE_CLIENT_ID"));
  body.set("client_secret", requireEnv("GOOGLE_CLIENT_SECRET"));
  body.set("refresh_token", await resolveRefreshToken());

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google OAuth ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = responseSchema.parse(await res.json());
  cached = {
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return cached.accessToken;
}
