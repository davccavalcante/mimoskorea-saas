import { buildShopSignedQuery, ensureFreshToken } from "./oauth";
import {
  type ShopeeEscrow,
  type ShopeeItemBase,
  type ShopeeItemBrief,
  type ShopeeOrder,
  type ShopInfo,
  shopeeEscrowSchema,
  shopeeItemBaseSchema,
  shopeeOrderSchema,
  shopInfoSchema,
} from "./types";

/**
 * Shopee Open Platform v2 client.
 *
 * Covered endpoints: shop info + warehouse, item list/base, order
 * list/detail, payment escrow. Every call uses `ensureFreshToken()` to
 * guarantee a valid access_token (refresh with a < 5 min buffer).
 *
 * Important limits:
 * - `order/get_order_list`: max window of **15 days** per call.
 * - `product/get_item_base_info`: max batch of **50 items**.
 * - `payment/get_escrow_detail`: 1 order_sn per call.
 * - Timestamp window: ~5 min (the "Invalid timestamp" gotcha).
 */

const HOST = process.env.SHOPEE_HOST || "https://partner.shopeemobile.com";

interface ShopeeResponse<T> {
  error?: string;
  message?: string;
  warning?: string;
  request_id?: string;
  response?: T;
}

async function shopeeFetch<T>(
  path: string,
  query: URLSearchParams,
): Promise<T> {
  const res = await fetch(`${HOST}${path}?${query.toString()}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Shopee ${res.status} ${path}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as ShopeeResponse<T>;
  if (data.error) {
    throw new Error(`Shopee ${data.error}: ${data.message ?? ""}`);
  }
  return data.response ?? ({} as T);
}

async function shopeePost<T>(
  path: string,
  query: URLSearchParams,
  body: unknown,
): Promise<T> {
  const res = await fetch(`${HOST}${path}?${query.toString()}`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopee ${res.status} ${path}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as ShopeeResponse<T>;
  if (data.error) {
    throw new Error(`Shopee ${data.error}: ${data.message ?? ""}`);
  }
  return data.response ?? ({} as T);
}

// ---------- Shop ----------

export async function getShopInfo(): Promise<ShopInfo> {
  // A14: no `'use cache'` — `ensureFreshToken()` has a side effect (writes
  // the rotated token). Caching would jam the refresh. The sync always wants
  // it fresh; the UI reads persisted YAML snapshots, not these functions.
  const token = await ensureFreshToken();
  const path = "/api/v2/shop/get_shop_info";
  const query = buildShopSignedQuery(
    path,
    token.access_token,
    String(token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? ""),
  );
  const raw = await shopeeFetch<unknown>(path, query);
  return shopInfoSchema.parse(raw);
}

// ---------- Items ----------

export interface ListItemsOptions {
  offset?: number;
  pageSize?: number;
  itemStatus?: ("NORMAL" | "BANNED" | "DELETED" | "UNLIST")[];
}

export async function getItemList(options: ListItemsOptions = {}): Promise<{
  items: ShopeeItemBrief[];
  hasNextPage: boolean;
  nextOffset: number;
}> {
  // A14: sem `'use cache'` (ver getShopInfo).
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/product/get_item_list";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  query.set("offset", String(options.offset ?? 0));
  query.set("page_size", String(options.pageSize ?? 50));
  for (const status of options.itemStatus ?? ["NORMAL"]) {
    query.append("item_status", status);
  }
  const raw = await shopeeFetch<{
    item?: { item_id: number; item_status?: string; update_time?: number }[];
    total_count?: number;
    has_next_page?: boolean;
    next_offset?: number;
  }>(path, query);
  return {
    items: (raw.item ?? []) as ShopeeItemBrief[],
    hasNextPage: !!raw.has_next_page,
    nextOffset: raw.next_offset ?? 0,
  };
}

/**
 * Batch get_item_base_info — max 50 IDs.
 */
export async function getItemBaseInfo(
  itemIds: number[],
): Promise<ShopeeItemBase[]> {
  if (itemIds.length === 0) return [];
  if (itemIds.length > 50) {
    throw new Error(
      "Shopee get_item_base_info aceita no máximo 50 IDs por chamada.",
    );
  }
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/product/get_item_base_info";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  query.set("item_id_list", itemIds.join(","));
  query.set("need_tax_info", "false");
  const raw = await shopeeFetch<{ item_list?: unknown[] }>(path, query);
  return (raw.item_list ?? []).map((r) => shopeeItemBaseSchema.parse(r));
}

// ---------- Orders ----------

export interface ListOrdersOptions {
  /** Unix epoch seconds. Default = now - 15 days. */
  timeFrom?: number;
  /** Unix epoch seconds. Default = now. */
  timeTo?: number;
  pageSize?: number;
  cursor?: string | undefined;
  timeRangeField?: "create_time" | "update_time";
  /** Status filter, ex.: READY_TO_SHIP. */
  orderStatus?: string;
}

/**
 * Lists paginated order_sn. Max window of 15 days.
 */
export async function getOrderList(
  options: ListOrdersOptions = {},
): Promise<{ orderSns: string[]; more: boolean; nextCursor: string }> {
  // A14: sem `'use cache'` (ver getShopInfo).
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/order/get_order_list";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  const now = Math.floor(Date.now() / 1000);
  const fifteenDaysAgo = now - 15 * 86_400;
  query.set("time_range_field", options.timeRangeField ?? "create_time");
  query.set("time_from", String(options.timeFrom ?? fifteenDaysAgo));
  query.set("time_to", String(options.timeTo ?? now));
  query.set("page_size", String(options.pageSize ?? 50));
  if (options.cursor) query.set("cursor", options.cursor);
  if (options.orderStatus) query.set("order_status", options.orderStatus);

  const raw = await shopeeFetch<{
    order_list?: { order_sn: string; order_status?: string }[];
    more?: boolean;
    next_cursor?: string;
  }>(path, query);
  return {
    orderSns: (raw.order_list ?? []).map((o) => o.order_sn),
    more: !!raw.more,
    nextCursor: raw.next_cursor ?? "",
  };
}

/**
 * Batch get_order_detail — max 50 SNs per call.
 * The optional fields cover the golden path (item_list + buyer + shipping).
 */
export async function getOrderDetail(
  orderSns: string[],
): Promise<ShopeeOrder[]> {
  if (orderSns.length === 0) return [];
  if (orderSns.length > 50) {
    throw new Error(
      "Shopee get_order_detail aceita no máximo 50 SNs por chamada.",
    );
  }
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/order/get_order_detail";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  query.set("order_sn_list", orderSns.join(","));
  query.set(
    "response_optional_fields",
    [
      // A7: `tracking_number` is NOT a `get_order_detail` v2 field (it comes
      // from the separate `logistics/get_tracking_number` endpoint). Removed so
      // we do not send an invalid field; `tracking_no` stays null in the snapshot (honest).
      "buyer_user_id",
      "buyer_username",
      "item_list",
      "recipient_address",
      "shipping_carrier",
      "total_amount",
      "currency",
      "create_time",
      "update_time",
      "order_status",
    ].join(","),
  );
  const raw = await shopeeFetch<{ order_list?: unknown[] }>(path, query);
  return (raw.order_list ?? []).map((r) => shopeeOrderSchema.parse(r));
}

/**
 * Compat: the old `listOrders(options)` API kept to avoid breaking imports.
 * Combines list + detail (up to 50 SNs).
 */
export async function listOrders(
  options: ListOrdersOptions = {},
): Promise<ShopeeOrder[]> {
  const { orderSns } = await getOrderList(options);
  if (orderSns.length === 0) return [];
  return await getOrderDetail(orderSns.slice(0, 50));
}

// ---------- Escrow ----------

export async function getEscrowDetail(orderSn: string): Promise<ShopeeEscrow> {
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/payment/get_escrow_detail";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  query.set("order_sn", orderSn);
  const raw = await shopeeFetch<{ order_income?: unknown }>(path, query);
  return shopeeEscrowSchema.parse({
    order_sn: orderSn,
    ...((raw.order_income as object) ?? {}),
  });
}

// ---------- Public helpers ----------

/**
 * Rebuilds the deep link to the product on the public storefront.
 * `https://shopee.com.br/product/{shop_id}/{item_id}`.
 */
export function productDeepLink(itemId: number, shopId?: string): string {
  const host = process.env.SHOPEE_STOREFRONT_HOST || "https://shopee.com.br";
  const sid = shopId || process.env.SHOPEE_SHOP_ID || "";
  return `${host}/product/${sid}/${itemId}`;
}

// ---------- Writes (price/stock) ----------
// Stubs — enable when the UI asks for them. Documented so they are not forgotten.

export async function updateItemPrice(
  itemId: number,
  priceBrl: number,
): Promise<{ ok: true }> {
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/product/update_price";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  await shopeePost(path, query, {
    item_id: itemId,
    price_list: [{ model_id: 0, original_price: priceBrl }],
  });
  return { ok: true };
}

export async function updateItemStock(
  itemId: number,
  stock: number,
): Promise<{ ok: true }> {
  const token = await ensureFreshToken();
  const shopId = String(
    token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
  );
  const path = "/api/v2/product/update_stock";
  const query = buildShopSignedQuery(path, token.access_token, shopId);
  await shopeePost(path, query, {
    item_id: itemId,
    stock_list: [{ model_id: 0, normal_stock: stock }],
  });
  return { ok: true };
}
