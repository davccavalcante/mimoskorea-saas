import { cacheLife, cacheTag } from "next/cache";
import { getAccessToken } from "./lwa";
import { type AmazonOrder, amazonOrderSchema } from "./types";

/**
 * Amazon SP-API client.
 *
 * Endpoint: `sellingpartnerapi-na.amazon.com` (Amazon BR uses marketplace
 * `A2Q3Y263D00KWC` on the NA endpoint).
 *
 * Status: minimal LWA-only client (`getMarketplaceParticipations` +
 * `listOrders`). RDT (Restricted Data Token) for customer PII is not used
 * here. Orders start flowing as soon as the three LWA credentials are
 * unlocked in Seller Central.
 */

const BR_MARKETPLACE_ID = "A2Q3Y263D00KWC";
const API_BASE = "https://sellingpartnerapi-na.amazon.com";

async function spFetch<T>(path: string): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "x-amz-access-token": token,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Amazon SP-API ${res.status} on ${path}: ${body.slice(0, 300)}`,
    );
  }
  return (await res.json()) as T;
}

/**
 * Live probe (no cache): validates the LWA chain (client id/secret +
 * refresh token) by calling `getMarketplaceParticipations` — the canonical
 * check of "the app is authorized and in which marketplaces". Touches no
 * PII, so no RDT needed. Errors are expected while the own SP-API app is
 * not registered and authorized.
 */
export async function probeParticipations(): Promise<{ marketplaces: number }> {
  const data = await spFetch<{ payload?: unknown[] }>(
    "/sellers/v1/marketplaceParticipations",
  );
  return {
    marketplaces: Array.isArray(data.payload) ? data.payload.length : 0,
  };
}

export interface ListOrdersOptions {
  createdAfter?: string;
  limit?: number;
}

export async function listOrders(
  options: ListOrdersOptions = {},
): Promise<AmazonOrder[]> {
  "use cache";
  cacheTag("amazon-orders");
  cacheLife({ revalidate: 900 });
  const params = new URLSearchParams();
  params.set("MarketplaceIds", BR_MARKETPLACE_ID);
  params.set(
    "CreatedAfter",
    options.createdAfter ??
      new Date(Date.now() - 30 * 86_400_000).toISOString(),
  );
  params.set("MaxResultsPerPage", String(Math.min(100, options.limit ?? 50)));

  const data = await spFetch<{ payload?: { Orders?: unknown[] } }>(
    `/orders/v0/orders?${params.toString()}`,
  );
  return (data.payload?.Orders ?? []).map((r) => amazonOrderSchema.parse(r));
}
