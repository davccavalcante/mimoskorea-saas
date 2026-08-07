import { cacheLife, cacheTag } from "next/cache";
import { type IntegrationStatus, integrationsFileSchema } from "./types";
import { readYaml } from "./yaml";

/**
 * Cached helpers for reading integration status.
 *
 * Pages in Cache Components mode (Next 16) need I/O to live inside a
 * `'use cache'` block or a `<Suspense>`. Since the integrations YAML is
 * only read for display, we cache it with a short TTL + a tag to
 * revalidate after writes (refresh routes call `revalidateTag('integrations', 'minutes')`).
 */

export async function getIntegrationStatus(
  key: keyof Awaited<ReturnType<typeof readIntegrations>>,
): Promise<IntegrationStatus | null> {
  "use cache";
  cacheTag("integrations");
  cacheLife("minutes");
  const file = await readIntegrations();
  return file?.[key] ?? null;
}

export async function readIntegrations() {
  "use cache";
  cacheTag("integrations");
  cacheLife("minutes");
  return readYaml("integrations.yaml", integrationsFileSchema);
}
