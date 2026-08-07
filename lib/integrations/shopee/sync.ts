import { revalidateTag } from "next/cache";
import { captureError } from "@/lib/observability";
import { recordActivity } from "@/lib/state/activity";
import {
  integrationsFileSchema,
  type ShopeeOrderRow,
  type ShopeeProductRow,
  shopeeOrdersFileSchema,
  shopeeProductsFileSchema,
  shopeeSyncStateSchema,
} from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

import {
  getItemBaseInfo,
  getItemList,
  getOrderDetail,
  getOrderList,
  productDeepLink,
} from "./client";
import { ensureFreshToken } from "./oauth";

/**
 * Shopee sync orchestrator: runs via cron OR manually via Server Action.
 *
 * Pipeline:
 *  1. Guarantees a fresh token.
 *  2. Items: get_item_list (offset-paginated) -> batches of 50 -> get_item_base_info.
 *     Persists in `data/state/shopee/products.yaml`.
 *  3. Orders: 15-day retroactive window -> get_order_list (cursor) -> batches of 50 -> get_order_detail.
 *     Persists in `data/state/shopee/orders.yaml`.
 *  4. Updates `integrations.yaml` shopee.status=connected.
 *  5. Updates the `shopee/sync-state.yaml` checkpoint.
 *
 * Lock: the `inflight` Promise prevents a parallel sync in the same instance.
 */

const STATE_PATH = "shopee/sync-state.yaml";
const PRODUCTS_PATH = "shopee/products.yaml";
const ORDERS_PATH = "shopee/orders.yaml";
const ORDER_WINDOW_DAYS = 15;
const ITEM_PAGE_SIZE = 50;
const ORDER_PAGE_SIZE = 50;

let inflight: Promise<SyncResult> | null = null;

export interface SyncResult {
  ok: boolean;
  items_synced: number;
  orders_synced: number;
  duration_ms: number;
  error?: string;
}

async function syncItems(shopId: string): Promise<ShopeeProductRow[]> {
  const all: ShopeeProductRow[] = [];
  let offset = 0;
  let safetyMaxPages = 200; // guards against an infinite loop (up to 10k items)
  while (safetyMaxPages-- > 0) {
    const { items, hasNextPage, nextOffset } = await getItemList({
      offset,
      pageSize: ITEM_PAGE_SIZE,
      itemStatus: ["NORMAL"],
    });
    if (items.length === 0) break;

    // Batch base_info — 50 IDs por chamada.
    const ids = items.map((i) => i.item_id);
    const bases = await getItemBaseInfo(ids);
    const now = new Date().toISOString();
    for (const b of bases) {
      const priceInfo = b.price_info?.[0];
      const stock = b.stock_info_v2?.summary_info?.total_available_stock ?? 0;
      all.push({
        item_id: b.item_id,
        name: b.item_name,
        sku: b.item_sku,
        status: b.item_status,
        price_brl: priceInfo?.current_price ?? priceInfo?.original_price ?? 0,
        stock,
        image_url: b.image?.image_url_list?.[0] ?? null,
        deep_link: productDeepLink(b.item_id, shopId),
        updated_at: now,
      });
    }

    if (!hasNextPage) break;
    offset = nextOffset;
  }
  return all;
}

async function syncOrders(_shopId: string): Promise<ShopeeOrderRow[]> {
  const all: ShopeeOrderRow[] = [];
  const now = Math.floor(Date.now() / 1000);
  const windowFrom = now - ORDER_WINDOW_DAYS * 86_400;
  let cursor: string | undefined;
  let safetyMaxPages = 100;
  while (safetyMaxPages-- > 0) {
    const { orderSns, more, nextCursor } = await getOrderList({
      timeFrom: windowFrom,
      timeTo: now,
      pageSize: ORDER_PAGE_SIZE,
      cursor,
    });
    if (orderSns.length === 0) break;

    const details = await getOrderDetail(orderSns);
    for (const d of details) {
      const totalQty = d.item_list.reduce(
        (s, i) => s + (i.model_quantity_purchased ?? 0),
        0,
      );
      all.push({
        order_sn: d.order_sn,
        status: d.order_status,
        buyer: d.buyer_username,
        total_brl: d.total_amount,
        currency: d.currency,
        item_count: totalQty || d.item_list.length,
        tracking_no: d.tracking_no || null,
        carrier: d.shipping_carrier || null,
        created_at: new Date(d.create_time * 1000).toISOString(),
        updated_at: d.update_time
          ? new Date(d.update_time * 1000).toISOString()
          : null,
      });
    }
    if (!more || !nextCursor) break;
    cursor = nextCursor;
  }
  return all;
}

async function persistResults(
  shopId: string,
  items: ShopeeProductRow[],
  orders: ShopeeOrderRow[],
): Promise<void> {
  const now = new Date().toISOString();
  const windowFromIso = new Date(
    Date.now() - ORDER_WINDOW_DAYS * 86_400 * 1000,
  ).toISOString();
  const windowToIso = now;

  await writeYaml(
    PRODUCTS_PATH,
    {
      shop_id: shopId,
      synced_at: now,
      rows: items,
    },
    shopeeProductsFileSchema,
  );
  await writeYaml(
    ORDERS_PATH,
    {
      shop_id: shopId,
      synced_at: now,
      window_from: windowFromIso,
      window_to: windowToIso,
      rows: orders,
    },
    shopeeOrdersFileSchema,
  );

  await writeYaml(
    STATE_PATH,
    {
      last_run_at: now,
      last_order_cursor: null,
      last_order_window_to: Math.floor(Date.now() / 1000),
      items_synced: items.length,
      orders_synced: orders.length,
      last_error: null,
    },
    shopeeSyncStateSchema,
  );

  // Updates the integrations.yaml aggregated status.
  const integrations =
    (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
  integrations.shopee = {
    status: "connected",
    last_synced_at: now,
    last_error: null,
    row_count: items.length,
  };
  await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
}

export async function syncShopee(): Promise<SyncResult> {
  if (inflight) return inflight;
  inflight = (async () => {
    const started = Date.now();
    try {
      const token = await ensureFreshToken();
      const shopId = String(
        token.extra?.shop_id ?? process.env.SHOPEE_SHOP_ID ?? "",
      );
      if (!shopId)
        throw new Error("Shopee shop_id ausente em env e em sidecar.");

      const items = await syncItems(shopId);
      const orders = await syncOrders(shopId);
      await persistResults(shopId, items, orders);

      revalidateTag("shopee-items", "minutes");
      revalidateTag("shopee-orders", "minutes");
      revalidateTag("shopee-shop-info", "minutes");
      revalidateTag("integrations", "minutes");

      await recordActivity({
        kind: "integration.refresh",
        target: "shopee",
        detail: `sync ok: ${items.length} itens, ${orders.length} pedidos (${ORDER_WINDOW_DAYS}d)`,
      });

      return {
        ok: true,
        items_synced: items.length,
        orders_synced: orders.length,
        duration_ms: Date.now() - started,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await writeYaml(
        STATE_PATH,
        {
          last_run_at: new Date().toISOString(),
          last_order_cursor: null,
          last_order_window_to: null,
          items_synced: 0,
          orders_synced: 0,
          last_error: message.slice(0, 300),
        },
        shopeeSyncStateSchema,
      ).catch((e) => captureError(e, { where: "shopee-sync-state-write" }));
      await recordActivity({
        kind: "integration.error",
        target: "shopee",
        detail: `sync falhou: ${message.slice(0, 200)}`,
      }).catch(() => {});
      return {
        ok: false,
        items_synced: 0,
        orders_synced: 0,
        duration_ms: Date.now() - started,
        error: message,
      };
    }
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}
