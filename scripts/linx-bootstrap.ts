/**
 * Copies the initial Linx export NDJSONs into `data/snapshots/`.
 * Needed to populate `/products` before the first live Linx call.
 *
 * Source: export directory configurable via the `LINX_SNAPSHOT_SOURCE` env
 *         (default `../linx-export/data/saida`), containing
 *         {LinxProdutos,LinxProdutosTabelas,LinxProdutosDepositos}.ndjson.
 * Destination: ./data/snapshots/{linx-products,linx-product-tables,linx-product-warehouses}.ndjson
 *
 * Note: the live refresh (`scripts/linx-refresh.ts`) does NOT depend on
 * this — it calls the Linx API directly. This bootstrap is only the seed.
 */

import { copyFile, mkdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const PROJECT_ROOT = process.cwd();
const SAIDA = process.env.LINX_SNAPSHOT_SOURCE
  ? resolve(process.env.LINX_SNAPSHOT_SOURCE)
  : resolve(PROJECT_ROOT, "..", "linx-export", "data", "saida");

const COPIES: { source: string; dest: string; required: boolean }[] = [
  {
    source: join(SAIDA, "LinxProdutos.ndjson"),
    dest: join(PROJECT_ROOT, "data", "snapshots", "linx-products.ndjson"),
    required: true,
  },
  {
    source: join(SAIDA, "LinxProdutosTabelas.ndjson"),
    dest: join(PROJECT_ROOT, "data", "snapshots", "linx-product-tables.ndjson"),
    required: false,
  },
  {
    source: join(SAIDA, "LinxProdutosDepositos.ndjson"),
    dest: join(
      PROJECT_ROOT,
      "data",
      "snapshots",
      "linx-product-warehouses.ndjson",
    ),
    required: false,
  },
];

async function main() {
  for (const item of COPIES) {
    const sourceStat = await stat(item.source).catch(() => null);
    if (!sourceStat) {
      const msg = `[linx-bootstrap] Missing source: ${item.source}`;
      if (item.required) {
        console.error(msg);
        console.error(
          "[linx-bootstrap] Generate the Linx export and point LINX_SNAPSHOT_SOURCE at it, or use scripts/linx-refresh.ts (live API).",
        );
        process.exit(1);
      } else {
        console.warn(`${msg} (optional, skipped)`);
        continue;
      }
    }

    await mkdir(dirname(item.dest), { recursive: true });
    await copyFile(item.source, item.dest);
    const { readFile } = await import("node:fs/promises");
    const raw = await readFile(item.dest, "utf8");
    const lines = raw.split("\n").filter((l) => l.length > 0).length;
    console.log(
      `[linx-bootstrap] ${item.dest} — ${lines} lines (${(sourceStat.size / 1024).toFixed(1)} KB)`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
