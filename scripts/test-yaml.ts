/**
 * Smoke test for `lib/state/yaml.ts` — round-trip through fs (dev).
 * In prod (with BLOB_READ_WRITE_TOKEN set) it tests through Vercel Blob.
 *
 * ATTENTION: writes ONLY to the dedicated smoke file
 * `integrations.smoke.yaml`. It must NEVER touch the live
 * `integrations.yaml` — that file holds the real status of the connected
 * channels and this repository has no git history to recover it from.
 */

import {
  type IntegrationsFile,
  integrationsFileSchema,
} from "../lib/state/types.ts";
import { readYaml, writeYaml } from "../lib/state/yaml.ts";

const SMOKE_PATH = "integrations.smoke.yaml";
const SMOKE_ROW_COUNT = 42;

async function main() {
  const fixture: IntegrationsFile = {
    linx: {
      status: "connected",
      last_synced_at: new Date().toISOString(),
      last_error: null,
      row_count: SMOKE_ROW_COUNT,
    },
  };

  console.log(`[test-yaml] writing ${SMOKE_PATH} fixture...`);
  await writeYaml(SMOKE_PATH, fixture, integrationsFileSchema);

  console.log("[test-yaml] reading back...");
  const round = await readYaml(SMOKE_PATH, integrationsFileSchema);
  if (!round) throw new Error("readYaml returned null");
  if (round.linx?.row_count !== SMOKE_ROW_COUNT) {
    throw new Error(
      `row_count mismatch: expected ${SMOKE_ROW_COUNT}, got ${round.linx?.row_count}`,
    );
  }
  console.log("[test-yaml] OK — round-trip matches.");
  console.log(JSON.stringify(round, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
