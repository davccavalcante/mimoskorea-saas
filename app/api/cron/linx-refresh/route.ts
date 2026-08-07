import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { revalidateTag } from "next/cache";
import { timingSafeEqualStr } from "@/lib/auth/session";
import { extractSaida } from "@/lib/integrations/linx/extract-saida";
import { SNAPSHOT_FILES } from "@/lib/integrations/linx/snapshot";
import { recordActivity } from "@/lib/state/activity";
import { integrationsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * GET /api/cron/linx-refresh
 *
 * Triggered by Vercel Cron (configured in `vercel.json`). The
 * `Authorization: Bearer ${CRON_SECRET}` header is required; without it, 401.
 *
 * Same logic as `/api/linx/refresh` (manual POST), only with machine auth
 * and GET support (Vercel Cron sends GET).
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return Response.json(
      { ok: false, error: "CRON_SECRET não configurado" },
      { status: 503 },
    );
  }
  const auth = req.headers.get("authorization") ?? "";
  if (!timingSafeEqualStr(auth, `Bearer ${expected}`)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await extractSaida({ onlyMethod: "LinxProdutos" });
    const summary = result[0];
    if (!summary) throw new Error("extractSaida vazio");

    const dest = SNAPSHOT_FILES.products;
    const tmp = `${dest}.tmp`;
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(
      tmp,
      `${summary.rows.map((r) => JSON.stringify(r)).join("\n")}\n`,
      "utf8",
    );
    await rename(tmp, dest);

    const current =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    current.linx = {
      status: "connected",
      last_synced_at: new Date().toISOString(),
      last_error: null,
      row_count: summary.count,
    };
    await writeYaml("integrations.yaml", current, integrationsFileSchema);
    revalidateTag("linx-products", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "cron",
      target: "linx",
      detail: `cron diário: ${summary.count} produtos`,
    });

    return Response.json({ ok: true, count: summary.count });
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    await recordActivity({
      kind: "integration.error",
      actor: "cron",
      target: "linx",
      detail: message.slice(0, 200),
    }).catch(() => {});
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
