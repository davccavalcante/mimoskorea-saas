import { z } from "zod";
import { requireEnv } from "@/lib/env";
import { readChannelToken } from "@/lib/integrations/_oauth/helpers";

/**
 * Login With Amazon (LWA) — exchanges the `refresh_token` for a short-lived
 * `access_token` to call the SP-API.
 *
 * Required envs: `AMAZON_SPAPI_CLIENT_ID`, `AMAZON_SPAPI_CLIENT_SECRET`,
 * `AMAZON_SPAPI_REFRESH_TOKEN`. Generated via Seller Central → Apps &
 * Services → Develop Apps; the refresh token comes from the OAuth
 * authorization flow.
 */

const TOKEN_URL = "https://api.amazon.com/auth/o2/token";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

let cached: CachedToken | null = null;

const responseSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
});

export async function getAccessToken(): Promise<string> {
  if (cached && cached.expiresAt - 60_000 > Date.now())
    return cached.accessToken;

  // LWA requires the SP-API app's client_id/secret (generated in Seller
  // Central → Apps & Services → Develop Apps), NOT the AWS IAM credentials
  // (which are used for SigV4 on the SP-API calls themselves).
  const persisted = await readChannelToken("amazon-spapi-token.yaml");
  const refreshToken =
    persisted?.refresh_token || requireEnv("AMAZON_SPAPI_REFRESH_TOKEN");
  const body = new URLSearchParams();
  body.set("grant_type", "refresh_token");
  body.set("refresh_token", refreshToken);
  body.set("client_id", requireEnv("AMAZON_SPAPI_CLIENT_ID"));
  body.set("client_secret", requireEnv("AMAZON_SPAPI_CLIENT_SECRET"));

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`LWA ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = responseSchema.parse(await res.json());
  cached = {
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return cached.accessToken;
}
