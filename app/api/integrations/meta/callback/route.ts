import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
// Single source: includes the basePath, required for the redirect_uri under /saas.
import { getPublicOrigin } from "@/lib/integrations/_oauth/helpers";
import { exchangeCode } from "@/lib/integrations/meta/oauth";
import { recordActivity } from "@/lib/state/activity";
import { integrationsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * GET /api/integrations/meta/callback?code=...&state=...
 *
 * Facebook Login callback. Validates `state` against the cookie, exchanges
 * `code` for a long-lived token, persists it in data/state/meta-token.yaml
 * and updates integrations.yaml. Redirects to /settings/integrations.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const origin = getPublicOrigin(req);
  const back = (qs: string) =>
    NextResponse.redirect(`${origin}/settings/integrations?${qs}`);

  if (error) return back(`meta_error=${encodeURIComponent(error)}`);
  if (!code) return back("meta_error=missing_code");

  const cookieState = req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("meta_oauth_state="))
    ?.split("=")[1];
  if (!cookieState || cookieState !== state)
    return back("meta_error=state_mismatch");

  try {
    const token = await exchangeCode(code);
    const current =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    current.meta = {
      status: "connected",
      last_synced_at: new Date().toISOString(),
      last_error: null,
      row_count: null,
    };
    await writeYaml("integrations.yaml", current, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    revalidateTag("meta-campaigns", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      target: "meta",
      detail: `OAuth completo, token long-lived obtido (expira em ${
        token.expires_at
          ? new Date(token.expires_at).toISOString()
          : "desconhecido"
      })`,
    });
    return back("meta_connected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    await recordActivity({
      kind: "integration.error",
      target: "meta",
      detail: message.slice(0, 200),
    }).catch(() => {});
    return back(`meta_error=${encodeURIComponent(message.slice(0, 80))}`);
  }
}
