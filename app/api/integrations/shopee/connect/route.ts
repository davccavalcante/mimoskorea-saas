import { createHmac } from "node:crypto";
import { requireApiSession } from "@/lib/auth/guard";
import { getPublicOrigin, startOAuth } from "@/lib/integrations/_oauth/helpers";

/**
 * Shopee Open Platform OAuth — `/api/v2/shop/auth_partner`.
 * Signature: HMAC-SHA256(partner_key, partner_id + path + timestamp).
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  const partnerId = process.env.SHOPEE_PARTNER_ID;
  const partnerKey = process.env.SHOPEE_PARTNER_KEY;
  if (!partnerId || !partnerKey) {
    return Response.json(
      { ok: false, error: "SHOPEE_PARTNER_ID/KEY ausente" },
      { status: 503 },
    );
  }

  const path = "/api/v2/shop/auth_partner";
  const timestamp = Math.floor(Date.now() / 1000);
  const sign = createHmac("sha256", partnerKey)
    .update(`${partnerId}${path}${timestamp}`)
    .digest("hex");

  const redirect = `${getPublicOrigin(req)}/api/integrations/shopee/callback`;
  const params = new URLSearchParams();
  params.set("partner_id", partnerId);
  params.set("timestamp", String(timestamp));
  params.set("sign", sign);
  params.set("redirect", redirect);

  const host = process.env.SHOPEE_HOST || "https://partner.shopeemobile.com";
  const authorizeUrl = `${host}${path}?${params.toString()}`;
  return startOAuth({ authorizeUrl, cookieName: "shopee_oauth_state" });
}
