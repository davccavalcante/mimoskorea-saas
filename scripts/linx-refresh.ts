/**
 * Refreshes the NDJSON snapshot by calling Linx live.
 *
 * Usage: `npm run linx:refresh`
 * Requires the LINX_* envs to be set (see .env.example).
 *
 * 1. Calls `extractSaida({onlyMethod:'LinxProdutos'})`.
 * 2. Writes to `data/snapshots/linx-products.ndjson.tmp`.
 * 3. Atomic rename onto the final destination.
 * 4. Updates `data/state/integrations.yaml` with the linx status.
 */

import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

async function main() {
  const projectRoot = process.cwd();
  const dest = join(projectRoot, "data", "snapshots", "linx-products.ndjson");
  const tmp = `${dest}.tmp`;

  // Dynamic imports so the script still initializes without Linx envs
  // (and fails with a clear message instead of at the top level).
  const { extractSaida } = await import(
    "../lib/integrations/linx/extract-saida.ts"
  );
  const { writeYaml, readYaml } = await import("../lib/state/yaml.ts");
  const { integrationsFileSchema } = await import("../lib/state/types.ts");

  const startedAt = new Date().toISOString();
  console.log(`[linx-refresh] starting at ${startedAt}`);

  let result: Awaited<ReturnType<typeof extractSaida>>;
  try {
    result = await extractSaida({
      onlyMethod: "LinxProdutos",
      onProgress: (_method, total) =>
        process.stdout.write(`\r[linx-refresh] ${total} lines...`),
    });
  } catch (err) {
    console.error(
      "\n[linx-refresh] FAILURE:",
      err instanceof Error ? err.message : err,
    );
    await persistStatus(
      "error",
      0,
      err instanceof Error ? err.message : String(err),
    );
    process.exit(1);
  }

  process.stdout.write("\n");
  const summary = result[0];
  if (!summary) {
    console.error("[linx-refresh] empty response.");
    process.exit(1);
  }

  await mkdir(dirname(tmp), { recursive: true });
  const content = `${summary.rows.map((r) => JSON.stringify(r)).join("\n")}\n`;
  await writeFile(tmp, content, "utf8");
  await rename(tmp, dest);
  console.log(
    `[linx-refresh] snapshot written: ${summary.count} lines at ${dest}`,
  );

  await persistStatus("connected", summary.count, null);

  // Invalidates the Next cache when running inside the server runtime.
  // In the standalone CLI (no server up), revalidateTag is a silent no-op.
  try {
    const { revalidateTag } = await import("next/cache");
    revalidateTag("linx-products", "minutes");
    console.log("[linx-refresh] revalidateTag(linx-products) ok");
  } catch {
    // expected outside the Next context
  }

  async function persistStatus(
    status: "connected" | "error",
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
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
