import {
  backToSettings,
  logIntegrationEvent,
  persistChannelToken,
  readStateCookie,
} from "@/lib/integrations/_oauth/helpers";

/**
 * Amazon SP-API callback: receives `spapi_oauth_code` + `selling_partner_id`.
 * Exchanges it for a refresh_token via LWA (https://api.amazon.com/auth/o2/token).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("spapi_oauth_code");
  const sellerId = url.searchParams.get("selling_partner_id");
  const state = url.searchParams.get("state");
  const cookieState = readStateCookie(req, "amazon_spapi_oauth_state");

  if (!code) return backToSettings(req, "amazon_error=missing_code");
  if (!cookieState || cookieState !== state)
    return backToSettings(req, "amazon_error=state_mismatch");

  try {
    const body = new URLSearchParams();
    body.set("grant_type", "authorization_code");
    body.set("code", code);
    body.set("client_id", process.env.AMAZON_SPAPI_CLIENT_ID ?? "");
    body.set("client_secret", process.env.AMAZON_SPAPI_CLIENT_SECRET ?? "");

    const tokenRes = await fetch("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!tokenRes.ok) {
      const text = await tokenRes.text().catch(() => "");
      throw new Error(`LWA exchange ${tokenRes.status}: ${text.slice(0, 200)}`);
    }
    const data = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in?: number;
    };
    await persistChannelToken("amazon", "amazon-spapi-token.yaml", {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_in
        ? Date.now() + data.expires_in * 1000
        : undefined,
      extra: sellerId ? { selling_partner_id: sellerId } : undefined,
    });
    await logIntegrationEvent(
      "amazon",
      true,
      `OAuth completo, seller=${sellerId ?? "n/a"}`,
    );
    return backToSettings(req, "amazon_connected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    await logIntegrationEvent("amazon", false, message);
    return backToSettings(
      req,
      `amazon_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
