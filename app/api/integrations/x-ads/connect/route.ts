import { requireApiSession } from "@/lib/auth/guard";
import { backToSettings } from "@/lib/integrations/_oauth/helpers";

/**
 * X Ads uses OAuth 1.0a; the flow is not automated in this build (step 1
 * `POST /oauth/request_token` requires dedicated HMAC-SHA1 signing).
 *
 * Instead of redirecting to an external docs page, we send the user back to
 * `/settings/integrations` with a notice. The keys
 * (`X_ADS_API_KEY/SECRET/ACCESS_TOKEN/ACCESS_TOKEN_SECRET`) must be
 * generated in the developer.x.com panel and pasted manually into `.env`.
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  return backToSettings(req, "x_ads_notice=manual_setup_only");
}
