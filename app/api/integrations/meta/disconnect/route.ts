import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/guard";
// Single source: includes the basePath, required for the redirect under /saas.
import { getPublicOrigin } from "@/lib/integrations/_oauth/helpers";
import { recordActivity } from "@/lib/state/activity";
import { integrationsFileSchema, metaTokenSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * POST /api/integrations/meta/disconnect
 *
 * "Deletes" `meta-token.yaml` (overwrites with an empty token to invalidate
 * reads) and marks `integrations.yaml.meta.status = disconnected`. Does not
 * revoke the token on Facebook; only forgets it locally.
 */
export async function POST(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  try {
    // "Deletes" the sidecar by writing an empty shape (yaml.ts has no `delete`).
    // readPersistedToken will validate and return null when access_token is empty.
    await writeYaml("meta-token.yaml", { access_token: "" }, metaTokenSchema);

    const current =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    current.meta = {
      status: "disconnected",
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
      detail: "desconectado pelo usuário",
    });
    return NextResponse.redirect(
      `${getPublicOrigin(req)}/settings/integrations?meta_disconnected=1`,
      303,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    return NextResponse.redirect(
      `${getPublicOrigin(req)}/settings/integrations?meta_error=${encodeURIComponent(message.slice(0, 80))}`,
      303,
    );
  }
}
