import { backToSettings } from "@/lib/integrations/_oauth/helpers";

/**
 * X Ads OAuth 1.0a step 3: not implemented (see connect/route.ts).
 *
 * Route kept for compat: direct hits produce no error log (the "error" is
 * expected: stub). Just redirects with a notice.
 */
export async function GET(req: Request) {
  return backToSettings(req, "x_ads_notice=manual_setup_only");
}
