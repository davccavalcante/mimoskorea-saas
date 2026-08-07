import { cacheLife, cacheTag } from "next/cache";
import { requireEnv } from "@/lib/env";
import { getAccessToken } from "./oauth";
import {
  type MlItem,
  type MlOrder,
  type MlReputation,
  mlItemSchema,
  mlOrderSchema,
  mlReputationSchema,
} from "./types";

/**
 * Mercado Livre Marketplace API client.
 *
 * Auth: Bearer access_token via OAuth refresh (see oauth.ts).
 * Cache: 5 min (tag `ml-orders`, `ml-reputation`).
 */

const API_BASE = "https://api.mercadolibre.com";

async function mlFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Mercado Livre ${res.status} on ${path}: ${body.slice(0, 300)}`,
    );
  }
  return (await res.json()) as T;
}

export interface ListOrdersOptions {
  /** ISO date — orders created after. */
  since?: string;
  limit?: number;
}

export async function listOrders(
  options: ListOrdersOptions = {},
): Promise<MlOrder[]> {
  "use cache";
  cacheTag("ml-orders");
  cacheLife({ revalidate: 300 });
  const sellerId = requireEnv("MELI_USER_ID");
  const params = new URLSearchParams();
  params.set("seller", sellerId);
  params.set("sort", "date_desc");
  params.set("limit", String(Math.min(50, options.limit ?? 50)));
  if (options.since) params.set("order.date_created.from", options.since);

  const data = await mlFetch<{ results: unknown[] }>(
    `/orders/search?${params.toString()}`,
  );
  return (data.results ?? []).map((r) => mlOrderSchema.parse(r));
}

export async function getOrder(id: number | string): Promise<MlOrder> {
  "use cache";
  cacheTag(`ml-order-${id}`);
  cacheLife({ revalidate: 300 });
  const data = await mlFetch<unknown>(`/orders/${id}`);
  return mlOrderSchema.parse(data);
}

export async function listSellerItemIds(limit = 200): Promise<string[]> {
  "use cache";
  cacheTag("ml-item-ids");
  cacheLife({ revalidate: 600 });
  const sellerId = requireEnv("MELI_USER_ID");
  const out: string[] = [];
  let scrollId: string | undefined;
  while (out.length < limit) {
    const params = new URLSearchParams();
    params.set("search_type", "scan");
    params.set("limit", String(Math.min(50, limit - out.length)));
    if (scrollId) params.set("scroll_id", scrollId);
    const data = await mlFetch<{ results: string[]; scroll_id?: string }>(
      `/users/${sellerId}/items/search?${params.toString()}`,
    );
    if (!data.results?.length) break;
    out.push(...data.results);
    if (!data.scroll_id) break;
    scrollId = data.scroll_id;
  }
  return out;
}

export async function getItem(id: string): Promise<MlItem> {
  "use cache";
  cacheTag(`ml-item-${id}`);
  cacheLife({ revalidate: 600 });
  const data = await mlFetch<unknown>(`/items/${id}`);
  return mlItemSchema.parse(data);
}

export async function listSellerItems(limit = 50): Promise<MlItem[]> {
  const ids = await listSellerItemIds(limit);
  // Multiget: ML accepts CSV IDs, but calling individually with cache is simpler.
  const items = await Promise.all(
    ids.map((id) => getItem(id).catch(() => null)),
  );
  return items.filter((i): i is MlItem => i !== null);
}

export async function getReputation(): Promise<MlReputation> {
  "use cache";
  cacheTag("ml-reputation");
  cacheLife({ revalidate: 3600 });
  const sellerId = requireEnv("MELI_USER_ID");
  const data = await mlFetch<{ seller_reputation?: unknown }>(
    `/users/${sellerId}`,
  );
  return mlReputationSchema.parse(data.seller_reputation ?? {});
}
