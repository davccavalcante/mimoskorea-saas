import { createHmac, randomBytes } from "node:crypto";
import { requireEnv } from "@/lib/env";

/**
 * OAuth 1.0a signing for the X Ads API v12.
 *
 * Minimal implementation (HMAC-SHA1) — test against a known endpoint before
 * generalizing. Status: skeleton, Phase 6+ validates live.
 */

export function buildAuthorizationHeader(method: string, url: string): string {
  const consumerKey = requireEnv("X_ADS_API_KEY");
  const consumerSecret = requireEnv("X_ADS_API_SECRET");
  const accessToken = requireEnv("X_ADS_ACCESS_TOKEN");
  const accessSecret = requireEnv("X_ADS_ACCESS_TOKEN_SECRET");

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };

  // Inclui query params da URL no signature base.
  const u = new URL(url);
  const allParams: Record<string, string> = { ...oauthParams };
  u.searchParams.forEach((v, k) => {
    allParams[k] = v;
  });

  const paramString = Object.keys(allParams)
    .sort()
    .map((k) => `${pctEncode(k)}=${pctEncode(allParams[k]!)}`)
    .join("&");

  const baseUrl = `${u.protocol}//${u.host}${u.pathname}`;
  const signatureBase = [
    method.toUpperCase(),
    pctEncode(baseUrl),
    pctEncode(paramString),
  ].join("&");
  const signingKey = `${pctEncode(consumerSecret)}&${pctEncode(accessSecret)}`;

  const signature = createHmac("sha1", signingKey)
    .update(signatureBase)
    .digest("base64");
  oauthParams.oauth_signature = signature;

  const header = Object.keys(oauthParams)
    .sort()
    .map((k) => `${pctEncode(k)}="${pctEncode(oauthParams[k]!)}"`)
    .join(", ");
  return `OAuth ${header}`;
}

function pctEncode(s: string): string {
  return encodeURIComponent(s).replace(
    /[!*'()]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}
