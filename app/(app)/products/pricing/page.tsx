import { Tag, TrendDown, TrendUp } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { fmtBrl } from "@/lib/dashboard/sector-data";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listAllProducts } from "@/lib/integrations/wordpress/client";

export const metadata: Metadata = { title: "Preços por canal" };

/** Converts a Woo price string ("163.90", "") into a number; 0 when invalid. */
function toPrice(raw: string | undefined): number {
  if (!raw) return 0;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

interface PriceRow {
  /** Woo product id: the unique React key (store SKUs can repeat across products). */
  id: number;
  sku: string;
  name: string;
  regular: number;
  sale: number;
  discountPct: number;
  stock: number | null;
  mlAvg: number | null;
  spreadPct: number | null;
}

export default async function PricingPage() {
  await connection();

  const [linx, wooRes, mlRes] = await Promise.all([
    loadProductsSnapshot(),
    listAllProducts({ maxPages: 10 })
      .then((products) => ({ ok: true as const, products }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
    mlListOrders({ limit: 100 })
      .then((orders) => ({ ok: true as const, orders }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
  ]);

  const linxName = new Map(
    linx.map((p) => [p.cod_produto.toLowerCase(), p.nome]),
  );

  // Real Mercado Livre average price per SKU (from recent orders: a proxy
  // of the practiced sale price, weighted by quantity).
  const mlAgg = new Map<string, { total: number; qty: number }>();
  if (mlRes.ok) {
    for (const o of mlRes.orders) {
      for (const li of o.order_items) {
        const sku = li.item.seller_sku;
        if (!sku) continue;
        const cur = mlAgg.get(sku) ?? { total: 0, qty: 0 };
        cur.total += li.unit_price * li.quantity;
        cur.qty += li.quantity;
        mlAgg.set(sku, cur);
      }
    }
  }
  const mlAvgBySku = new Map<string, number>();
  for (const [sku, { total, qty }] of mlAgg)
    if (qty > 0) mlAvgBySku.set(sku, total / qty);

  // Rows: anchored on the Woo products (they have an explicit published price).
  const rows: PriceRow[] = wooRes.ok
    ? wooRes.products
        .map((p): PriceRow | null => {
          const sku = p.sku;
          if (!sku) return null;
          const id = p.id;
          const regular = toPrice(p.regular_price) || toPrice(p.price);
          if (regular === 0) return null;
          const saleRaw = toPrice(p.sale_price);
          const sale = saleRaw > 0 && saleRaw < regular ? saleRaw : regular;
          const discountPct =
            regular > 0 ? ((regular - sale) / regular) * 100 : 0;
          const mlAvg = mlAvgBySku.get(sku) ?? null;
          const effective = sale;
          const spreadPct =
            mlAvg && mlAvg > 0 ? ((effective - mlAvg) / mlAvg) * 100 : null;
          return {
            id,
            sku,
            name: linxName.get(sku.toLowerCase()) ?? p.name,
            regular,
            sale,
            discountPct,
            stock: p.stock_quantity ?? null,
            mlAvg,
            spreadPct,
          };
        })
        .filter((r): r is PriceRow => r !== null)
    : [];

  // Prioritizes SKUs priced on both channels, then highest price.
  rows.sort((a, b) => {
    const ca = a.mlAvg !== null ? 0 : 1;
    const cb = b.mlAvg !== null ? 0 : 1;
    if (ca !== cb) return ca - cb;
    return b.regular - a.regular;
  });

  const withPrice = rows.length;
  const avgPrice =
    withPrice > 0 ? rows.reduce((s, r) => s + r.regular, 0) / withPrice : 0;
  const onSale = rows.filter((r) => r.sale < r.regular).length;
  const bothChannels = rows.filter((r) => r.mlAvg !== null).length;

  return (
    <>
      <PageHeader
        eyebrow="Catálogo › Preços"
        title="Preços por canal"
        description="Preços de venda reais: WooCommerce (regular, promoção, estoque) cruzado com o preço médio praticado no Mercado Livre (dos pedidos recentes). Zero estimativa."
        meta={
          <Badge variant="secondary" className="gap-1.5">
            <Tag className="size-3.5" aria-hidden />{" "}
            {withPrice.toLocaleString("pt-BR")} SKUs com preço
          </Badge>
        }
      />

      {!wooRes.ok ? (
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["WooCommerce"]}
              message={`Catálogo Woo indisponível para leitura de preços (${wooRes.error}). Verifique as credenciais em Configurações › Integrações.`}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      ) : rows.length === 0 ? (
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["WooCommerce"]}
              message="Nenhum produto Woo com preço publicado foi encontrado."
              className="border-0 py-16"
            />
          </Block>
        </Section>
      ) : (
        <>
          <Section className="pt-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Block>
                <KpiStat
                  label="SKUs com preço"
                  valueText={withPrice.toLocaleString("pt-BR")}
                  caption="publicados na Woo"
                  size="md"
                />
              </Block>
              <Block>
                <KpiStat
                  label="Preço médio (regular)"
                  valueText={fmtBrl(avgPrice)}
                  caption="média Woo"
                  size="md"
                />
              </Block>
              <Block>
                <KpiStat
                  label="Em promoção"
                  valueText={onSale.toLocaleString("pt-BR")}
                  caption={
                    withPrice > 0
                      ? `${((onSale / withPrice) * 100).toFixed(0)}% do catálogo Woo`
                      : "—"
                  }
                  size="md"
                />
              </Block>
              <Block>
                <KpiStat
                  label="Preço nos 2 canais"
                  valueText={bothChannels.toLocaleString("pt-BR")}
                  caption={mlRes.ok ? "Woo + ML (30d)" : "ML indisponível"}
                  size="md"
                />
              </Block>
            </div>
          </Section>

          <Section
            title="Preço por SKU"
            description="Preço regular e promocional do WooCommerce, estoque e o preço médio real praticado no Mercado Livre. Spread = preço efetivo Woo vs. ML."
          >
            <Block padded={false} className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 font-medium">SKU</th>
                      <th className="px-4 py-2 font-medium">Produto</th>
                      <th className="px-4 py-2 text-right font-medium">
                        Regular (Woo)
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        Promo (Woo)
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        Estoque
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        Médio (ML)
                      </th>
                      <th className="px-4 py-2 text-right font-medium">
                        Spread
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 200).map((r) => (
                      <tr key={r.id} className="border-b border-border/50">
                        <td className="px-4 py-2 font-mono text-xs">
                          <Link
                            href={`/products/price-history?sku=${encodeURIComponent(r.sku)}`}
                            className="hover:underline"
                          >
                            {r.sku}
                          </Link>
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-2">
                          {r.name}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {fmtBrl(r.regular)}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {r.sale < r.regular ? (
                            <span className="inline-flex items-center gap-1.5">
                              {fmtBrl(r.sale)}
                              <Badge
                                variant="secondary"
                                className="text-[10px]"
                              >
                                -{r.discountPct.toFixed(0)}%
                              </Badge>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs">
                          {r.stock !== null ? (
                            r.stock.toLocaleString("pt-BR")
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {r.mlAvg !== null ? (
                            fmtBrl(r.mlAvg)
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs">
                          {r.spreadPct !== null ? (
                            <span
                              className={`inline-flex items-center gap-1 ${r.spreadPct > 0 ? "text-destructive" : "text-success"}`}
                            >
                              {r.spreadPct > 0 ? (
                                <TrendUp className="size-3" aria-hidden />
                              ) : (
                                <TrendDown className="size-3" aria-hidden />
                              )}
                              {r.spreadPct > 0 ? "+" : ""}
                              {r.spreadPct.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
                {rows.length.toLocaleString("pt-BR")} SKUs com preço Woo
                {mlRes.ok
                  ? ""
                  : " · Mercado Livre indisponível (preço médio ausente)"}
                . O preço médio do ML deriva dos pedidos dos últimos 30 dias
                (proxy do preço praticado). Clique num SKU para o histórico de
                preço.
              </p>
            </Block>
          </Section>
        </>
      )}
    </>
  );
}
