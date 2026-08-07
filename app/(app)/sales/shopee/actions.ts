"use server";

import { syncShopee } from "@/lib/integrations/shopee/sync";

/**
 * Server Action: triggers a manual `syncShopee()` from the `/sales/shopee`
 * page. Idempotent; `syncShopee` already holds an in-memory lock.
 */
export async function refreshShopeeAction(): Promise<void> {
  const result = await syncShopee();
  if (!result.ok) throw new Error(result.error || "Sync Shopee falhou.");
}
