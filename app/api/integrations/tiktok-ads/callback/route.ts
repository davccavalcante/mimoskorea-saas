import { revalidateTag } from "next/cache";
import {
  backToSettings,
  logIntegrationEvent,
  persistChannelToken,
  readStateCookie,
} from "@/lib/integrations/_oauth/helpers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code =
    url.searchParams.get("auth_code") ?? url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = readStateCookie(req, "tiktok_ads_oauth_state");

  if (!code) return backToSettings(req, "tiktok_ads_error=missing_code");
  if (!cookieState || cookieState !== state)
    return backToSettings(req, "tiktok_ads_error=state_mismatch");

  try {
    const tokenRes = await fetch(
      "https://business-api.tiktok.com/open_api/v1.3/oauth2/access_token/",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: process.env.TIKTOK_APP_ID ?? "",
          secret: process.env.TIKTOK_APP_SECRET ?? "",
          auth_code: code,
        }),
      },
    );
    if (!tokenRes.ok) {
      const text = await tokenRes.text().catch(() => "");
      throw new Error(
        `token exchange ${tokenRes.status}: ${text.slice(0, 200)}`,
      );
    }
    const data = (await tokenRes.json()) as {
      data?: { access_token?: string; advertiser_ids?: string[] };
      message?: string;
      code?: number;
    };
    if (data.code !== 0 || !data.data?.access_token) {
      throw new Error(data.message || "TikTok não devolveu access_token");
    }
    await persistChannelToken("tiktok_ads", "tiktok-ads-token.yaml", {
      access_token: data.data.access_token,
      extra: data.data.advertiser_ids?.length
        ? { advertiser_ids: data.data.advertiser_ids.join(",") }
        : undefined,
    });
    revalidateTag("tiktok-campaigns", "minutes");
    await logIntegrationEvent("tiktok_ads", true, "OAuth completo");
    return backToSettings(req, "tiktok_ads_connected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    await logIntegrationEvent("tiktok_ads", false, message);
    return backToSettings(
      req,
      `tiktok_ads_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
