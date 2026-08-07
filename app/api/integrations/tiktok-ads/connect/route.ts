import { requireApiSession } from "@/lib/auth/guard";
import { getPublicOrigin, startOAuth } from "@/lib/integrations/_oauth/helpers";

/**
 * TikTok Ads OAuth.
 *
 * Necessita app aprovado em https://business-api.tiktok.com/portal/apps com
 * `app_id` (== client_key) + `secret`.
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  const appId = process.env.TIKTOK_APP_ID;
  if (!appId) {
    return Response.json(
      { ok: false, error: "TIKTOK_APP_ID ausente" },
      { status: 503 },
    );
  }
  const redirect = `${getPublicOrigin(req)}/api/integrations/tiktok-ads/callback`;
  const params = new URLSearchParams();
  params.set("app_id", appId);
  params.set("redirect_uri", redirect);
  const authorizeUrl = `https://business-api.tiktok.com/portal/auth?${params.toString()}`;
  return startOAuth({ authorizeUrl, cookieName: "tiktok_ads_oauth_state" });
}
