import { timingSafeEqualStr } from "@/lib/auth/session";
import { listSellerItems } from "@/lib/integrations/mercadolivre/client";
import { listAllProducts } from "@/lib/integrations/wordpress/client";
import { recordActivity } from "@/lib/state/activity";
import {
  type PriceSnapshotEntry,
  priceSnapshotFileSchema,
} from "@/lib/state/types";
import { writeYaml } from "@/lib/state/yaml";

/**
 * GET /api/cron/price-snapshot
 *
 * Daily Vercel cron (see vercel.json). Auth: `Bearer ${CRON_SECRET}`.
 * Captures Woo + ML prices per SKU and writes them to
 * `data/state/price-history/{YYYY-MM-DD}.yaml`.
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return Response.json(
      { ok: false, error: "CRON_SECRET ausente" },
      { status: 503 },
    );
  }
  const auth = req.headers.get("authorization") ?? "";
  if (!timingSafeEqualStr(auth, `Bearer ${expected}`)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const date = new Date().toISOString().slice(0, 10);
  const entries: PriceSnapshotEntry[] = [];

  const [wooR, mlR] = await Promise.allSettled([
    listAllProducts({ maxPages: 30 }),
    listSellerItems(200),
  ]);

  if (wooR.status === "fulfilled") {
    for (const p of wooR.value) {
      const price = Number(p.price || p.regular_price || "0");
      if (!p.sku || price <= 0) continue;
      entries.push({
        sku: p.sku,
        channel: "woocommerce",
        price_brl: price,
        name: p.name,
      });
    }
  }
  if (mlR.status === "fulfilled") {
    for (const i of mlR.value) {
      const sku = i.seller_sku || i.id;
      if (!sku || i.price <= 0) continue;
      entries.push({
        sku,
        channel: "mercadolivre",
        price_brl: i.price,
        name: i.title,
      });
    }
  }

  try {
    await writeYaml(
      `price-history/${date}.yaml`,
      { date, entries },
      priceSnapshotFileSchema,
    );
    await recordActivity({
      kind: "integration.refresh",
      actor: "cron",
      target: "price-snapshot",
      detail: `${entries.length} preços capturados`,
    });
    return Response.json({ ok: true, date, count: entries.length });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "erro" },
      { status: 500 },
    );
  }
}
