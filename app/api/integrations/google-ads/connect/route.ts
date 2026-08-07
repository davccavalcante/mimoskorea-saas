import { requireApiSession } from "@/lib/auth/guard";
import { getPublicOrigin, startOAuth } from "@/lib/integrations/_oauth/helpers";

/**
 * GET /api/integrations/google-ads/connect
 *
 * Starts the Google OAuth. The `adwords` scope unlocks the Google Ads API.
 * The callback writes `data/state/google-ads-token.yaml` with the refresh_token.
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return Response.json(
      { ok: false, error: "GOOGLE_CLIENT_ID ausente" },
      { status: 503 },
    );
  }
  const redirect = `${getPublicOrigin(req)}/api/integrations/google-ads/callback`;
  const params = new URLSearchParams();
  params.set("client_id", clientId);
  params.set("redirect_uri", redirect);
  params.set("scope", "https://www.googleapis.com/auth/adwords");
  params.set("response_type", "code");
  params.set("access_type", "offline");
  params.set("prompt", "consent");

  const authorizeUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  return startOAuth({ authorizeUrl, cookieName: "google_ads_oauth_state" });
}
