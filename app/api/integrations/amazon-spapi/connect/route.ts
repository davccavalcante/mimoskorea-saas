import { requireApiSession } from "@/lib/auth/guard";
import { getPublicOrigin, startOAuth } from "@/lib/integrations/_oauth/helpers";

/**
 * Amazon Seller Central OAuth (SP-API authorization workflow).
 *
 * The base URL depends on the marketplace; BR uses the US endpoint:
 * https://sellercentral.amazon.com.br/apps/authorize/consent
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  const appId = process.env.AMAZON_APP_ID;
  if (!appId) {
    return Response.json(
      { ok: false, error: "AMAZON_APP_ID ausente" },
      { status: 503 },
    );
  }
  const redirect = `${getPublicOrigin(req)}/api/integrations/amazon-spapi/callback`;
  const params = new URLSearchParams();
  params.set("application_id", appId);
  params.set("redirect_uri", redirect);
  params.set("version", "beta");

  const authorizeUrl = `https://sellercentral.amazon.com.br/apps/authorize/consent?${params.toString()}`;
  return startOAuth({ authorizeUrl, cookieName: "amazon_spapi_oauth_state" });
}
