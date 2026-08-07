import { revalidateTag } from "next/cache";
import {
  backToSettings,
  getPublicOrigin,
  logIntegrationEvent,
  persistChannelToken,
  readStateCookie,
} from "@/lib/integrations/_oauth/helpers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const cookieState = readStateCookie(req, "google_ads_oauth_state");

  if (error)
    return backToSettings(req, `google_ads_error=${encodeURIComponent(error)}`);
  if (!code) return backToSettings(req, "google_ads_error=missing_code");
  if (!cookieState || cookieState !== state)
    return backToSettings(req, "google_ads_error=state_mismatch");

  try {
    const redirect = `${getPublicOrigin(req)}/api/integrations/google-ads/callback`;
    const body = new URLSearchParams();
    body.set("grant_type", "authorization_code");
    body.set("code", code);
    body.set("redirect_uri", redirect);
    body.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "");
    body.set("client_secret", process.env.GOOGLE_CLIENT_SECRET ?? "");

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!tokenRes.ok) {
      const text = await tokenRes.text().catch(() => "");
      throw new Error(
        `token exchange ${tokenRes.status}: ${text.slice(0, 200)}`,
      );
    }
    const data = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      token_type?: string;
    };
    await persistChannelToken("google_ads", "google-ads-token.yaml", {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      token_type: data.token_type,
      expires_at: data.expires_in
        ? Date.now() + data.expires_in * 1000
        : undefined,
      scope: data.scope,
    });
    revalidateTag("google-ads-campaigns", "minutes");
    await logIntegrationEvent(
      "google_ads",
      true,
      `OAuth completo, refresh_token ${data.refresh_token ? "recebido" : "AUSENTE: autorize com prompt=consent"}`,
    );
    return backToSettings(req, "google_ads_connected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    await logIntegrationEvent("google_ads", false, message);
    return backToSettings(
      req,
      `google_ads_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
