/**
 * Captures the daily Woo + ML price snapshot per SKU.
 * Persists to `data/state/price-history/{YYYY-MM-DD}.yaml`.
 *
 * Usage: `npm run price:snapshot` (manual) or the server cron.
 */

async function main() {
  const { listAllProducts } = await import(
    "../lib/integrations/wordpress/client.ts"
  );
  const { listSellerItems } = await import(
    "../lib/integrations/mercadolivre/client.ts"
  );
  const { writeYaml } = await import("../lib/state/yaml.ts");
  const { priceSnapshotFileSchema } = await import("../lib/state/types.ts");

  const date = new Date().toISOString().slice(0, 10);
  console.log(`[price-snapshot] starting capture for ${date}`);

  const [wooResult, mlResult] = await Promise.allSettled([
    listAllProducts({ maxPages: 30 }),
    listSellerItems(200),
  ]);

  const entries: Array<{
    sku: string;
    channel: "woocommerce" | "mercadolivre";
    price_brl: number;
    name?: string;
  }> = [];

  if (wooResult.status === "fulfilled") {
    for (const p of wooResult.value) {
      const sku = p.sku;
      const price = Number(p.price || p.regular_price || "0");
      if (!sku || price <= 0) continue;
      entries.push({
        sku,
        channel: "woocommerce",
        price_brl: price,
        name: p.name,
      });
    }
    console.log(`[price-snapshot] Woo: ${wooResult.value.length} products`);
  } else {
    console.warn(`[price-snapshot] Woo failed: ${wooResult.reason}`);
  }

  if (mlResult.status === "fulfilled") {
    for (const i of mlResult.value) {
      const sku = i.seller_sku || i.id;
      if (!sku || i.price <= 0) continue;
      entries.push({
        sku,
        channel: "mercadolivre",
        price_brl: i.price,
        name: i.title,
      });
    }
    console.log(`[price-snapshot] ML: ${mlResult.value.length} listings`);
  } else {
    console.warn(`[price-snapshot] ML failed: ${mlResult.reason}`);
  }

  await writeYaml(
    `price-history/${date}.yaml`,
    { date, entries },
    priceSnapshotFileSchema,
  );
  console.log(`[price-snapshot] written: ${entries.length} entries`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
