import { createHmac } from "node:crypto";
import { revalidateTag } from "next/cache";
import {
  backToSettings,
  logIntegrationEvent,
  persistChannelToken,
  readStateCookie,
} from "@/lib/integrations/_oauth/helpers";

/**
 * Shopee callback: receives `code` + `shop_id` + `main_account_id`.
 * Exchanges it for access_token + refresh_token via `/api/v2/auth/token/get`.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const shopId = url.searchParams.get("shop_id");
  const state = url.searchParams.get("state");
  const cookieState = readStateCookie(req, "shopee_oauth_state");

  if (!code || !shopId)
    return backToSettings(req, "shopee_error=missing_code_or_shop");
  if (!cookieState || cookieState !== state)
    return backToSettings(req, "shopee_error=state_mismatch");

  try {
    const partnerId = process.env.SHOPEE_PARTNER_ID ?? "";
    const partnerKey = process.env.SHOPEE_PARTNER_KEY ?? "";
    const path = "/api/v2/auth/token/get";
    const ts = Math.floor(Date.now() / 1000);
    const sign = createHmac("sha256", partnerKey)
      .update(`${partnerId}${path}${ts}`)
      .digest("hex");

    const params = new URLSearchParams({
      partner_id: partnerId,
      timestamp: String(ts),
      sign,
    });

    const host = process.env.SHOPEE_HOST || "https://partner.shopeemobile.com";
    const tokenRes = await fetch(`${host}${path}?${params.toString()}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        shop_id: Number(shopId),
        partner_id: Number(partnerId),
      }),
    });
    if (!tokenRes.ok) {
      const text = await tokenRes.text().catch(() => "");
      throw new Error(
        `token exchange ${tokenRes.status}: ${text.slice(0, 200)}`,
      );
    }
    const data = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expire_in?: number;
      error?: string;
      message?: string;
    };
    if (!data.access_token) {
      throw new Error(
        data.message || data.error || "access_token ausente na resposta",
      );
    }
    await persistChannelToken("shopee", "shopee-token.yaml", {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expire_in
        ? Date.now() + data.expire_in * 1000
        : undefined,
      extra: { shop_id: shopId },
    });
    revalidateTag("shopee-orders", "minutes");
    await logIntegrationEvent(
      "shopee",
      true,
      `OAuth completo, shop_id=${shopId}`,
    );
    return backToSettings(req, "shopee_connected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    await logIntegrationEvent("shopee", false, message);
    return backToSettings(
      req,
      `shopee_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
