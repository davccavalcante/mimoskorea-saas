import { cacheLife, cacheTag } from "next/cache";
import { requireEnv } from "@/lib/env";
import {
  type WooOrder,
  type WooProduct,
  wooOrderSchema,
  wooProductSchema,
} from "./types";

/**
 * WooCommerce REST v3 client.
 *
 * Auth: basic via consumer key/secret (HTTPS). An HTTP fallback would use
 * the `oauth_consumer_key`/`oauth_signature_method=PLAINTEXT` query, but
 * mimoskorea.com.br is already HTTPS so we do not need it.
 *
 * Cache: 5 min for listings (tags `woocommerce-orders`, `woocommerce-products`).
 */

function authHeader(): string {
  const key = requireEnv("WOOCOMMERCE_CONSUMER_KEY");
  const secret = requireEnv("WOOCOMMERCE_CONSUMER_SECRET");
  return `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;
}

function apiBase(): string {
  return requireEnv("WOOCOMMERCE_API_URL").replace(/\/$/, "");
}

async function wooFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${apiBase()}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: authHeader(),
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `WooCommerce ${res.status} on ${path}: ${body.slice(0, 300)}`,
    );
  }
  return (await res.json()) as T;
}

export interface ListOrdersOptions {
  /** ISO date — orders created after. */
  after?: string;
  perPage?: number;
  status?: string;
}

export async function listOrders(
  options: ListOrdersOptions = {},
): Promise<WooOrder[]> {
  "use cache";
  cacheTag("woocommerce-orders");
  cacheLife({ revalidate: 300 });
  const params = new URLSearchParams();
  params.set("per_page", String(Math.min(100, options.perPage ?? 50)));
  if (options.after) params.set("after", options.after);
  if (options.status) params.set("status", options.status);
  params.set("orderby", "date");
  params.set("order", "desc");

  const raw = await wooFetch<unknown[]>(`/orders?${params.toString()}`);
  return raw.map((r) => wooOrderSchema.parse(r));
}

export interface ListProductsOptions {
  perPage?: number;
  search?: string;
  sku?: string;
}

export async function listProducts(
  options: ListProductsOptions = {},
): Promise<WooProduct[]> {
  "use cache";
  cacheTag("woocommerce-products");
  cacheLife({ revalidate: 300 });
  const params = new URLSearchParams();
  params.set("per_page", String(Math.min(100, options.perPage ?? 50)));
  if (options.search) params.set("search", options.search);
  if (options.sku) params.set("sku", options.sku);

  const raw = await wooFetch<unknown[]>(`/products?${params.toString()}`);
  return raw.map((r) => wooProductSchema.parse(r));
}

export async function getOrder(id: number): Promise<WooOrder> {
  "use cache";
  cacheTag(`woocommerce-order-${id}`);
  cacheLife({ revalidate: 300 });
  const raw = await wooFetch<unknown>(`/orders/${id}`);
  return wooOrderSchema.parse(raw);
}

export async function getProduct(id: number): Promise<WooProduct> {
  "use cache";
  cacheTag(`woocommerce-product-${id}`);
  cacheLife({ revalidate: 600 });
  const raw = await wooFetch<unknown>(`/products/${id}`);
  return wooProductSchema.parse(raw);
}

/**
 * Lists published products (with photos), paginating. Cap configurable via
 * `maxPages`. Uses the full schema (`wooProductSchema`) — returns images,
 * categories, prices.
 */
export async function listAllProducts(
  options: { maxPages?: number } = {},
): Promise<WooProduct[]> {
  "use cache";
  cacheTag("woocommerce-products");
  cacheLife({ revalidate: 600 });
  const out: WooProduct[] = [];
  const PER_PAGE = 100;
  const maxPages = Math.min(options.maxPages ?? 30, 50);
  for (let page = 1; page <= maxPages; page += 1) {
    const params = new URLSearchParams();
    params.set("per_page", String(PER_PAGE));
    params.set("page", String(page));
    const batch = await wooFetch<unknown[]>(`/products?${params.toString()}`);
    if (!batch.length) break;
    for (const r of batch) out.push(wooProductSchema.parse(r));
    if (batch.length < PER_PAGE) break;
  }
  return out;
}

/**
 * Lists every SKU published on Woo, paginating ?page=. 50-page cap
 * (5000 SKUs) to bound cost. Used by the Linx x Woo cross-reference in
 * /products and /products/stock-sync.
 */
export async function listAllProductSkus(): Promise<string[]> {
  "use cache";
  cacheTag("woocommerce-product-skus");
  cacheLife({ revalidate: 600 });
  const skus: string[] = [];
  const PER_PAGE = 100;
  const MAX_PAGES = 50;
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const params = new URLSearchParams();
    params.set("per_page", String(PER_PAGE));
    params.set("page", String(page));
    params.set("_fields", "sku");
    const batch = await wooFetch<{ sku?: string }[]>(
      `/products?${params.toString()}`,
    );
    if (!batch.length) break;
    for (const r of batch) {
      if (r.sku && r.sku.length > 0) skus.push(r.sku);
    }
    if (batch.length < PER_PAGE) break;
  }
  return skus;
}
