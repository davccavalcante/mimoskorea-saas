import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { revalidateTag } from "next/cache";
import { requireApiSession } from "@/lib/auth/guard";
import { extractSaida } from "@/lib/integrations/linx/extract-saida";
import { SNAPSHOT_FILES } from "@/lib/integrations/linx/snapshot";
import { captureError } from "@/lib/observability";
import { recordActivity } from "@/lib/state/activity";
import { integrationsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * POST /api/linx/refresh
 *
 * Refreshes the `LinxProdutos` snapshot live (triggers extraction on the ERP).
 * Requires an authenticated session; avoids DoS amplification against Linx.
 */
export async function POST(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;

  const startedAt = new Date().toISOString();

  try {
    const result = await extractSaida({ onlyMethod: "LinxProdutos" });
    const summary = result[0];
    if (!summary) {
      throw new Error("extractSaida retornou vazio");
    }

    const dest = SNAPSHOT_FILES.products;
    const tmp = `${dest}.tmp`;
    await mkdir(dirname(dest), { recursive: true });
    const content = `${summary.rows.map((r) => JSON.stringify(r)).join("\n")}\n`;
    await writeFile(tmp, content, "utf8");
    await rename(tmp, dest);

    await persistStatus("connected", summary.count, null);
    revalidateTag("linx-products", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      target: "linx",
      detail: `LinxProdutos atualizado: ${summary.count} linhas em ${summary.pages} páginas`,
    });

    return Response.json({
      ok: true,
      count: summary.count,
      pages: summary.pages,
      startedAt,
      finishedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await persistStatus("error", 0, message).catch((e) =>
      captureError(e, { where: "linx-refresh-persist-status" }),
    );
    await recordActivity({
      kind: "integration.error",
      target: "linx",
      detail: message.slice(0, 200),
    });
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}

async function persistStatus(
  status: "connected" | "error" | "disconnected" | "pending",
  rowCount: number,
  lastError: string | null,
) {
  const current =
    (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
  current.linx = {
    status,
    last_synced_at: new Date().toISOString(),
    last_error: lastError,
    row_count: rowCount,
  };
  await writeYaml("integrations.yaml", current, integrationsFileSchema);
}
