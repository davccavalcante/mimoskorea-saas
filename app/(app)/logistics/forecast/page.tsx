import { Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { forecastStockout } from "@/lib/analytics/stockout";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import {
  listAllProducts as wooListAllProducts,
  listOrders as wooListOrders,
} from "@/lib/integrations/wordpress/client";

export const metadata: Metadata = { title: "Forecast & ruptura" };

const WINDOW_DAYS = 90;

export default async function ForecastPage() {
  await connection();
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
  const [woo, ml, wooProductsRes] = await Promise.all([
    wooListOrders({ after: since, perPage: 100 }).catch(() => []),
    mlListOrders({ since, limit: 50 }).catch(() => []),
    wooListAllProducts({ maxPages: 10 })
      .then((products) => ({ ok: true as const, products }))
      .catch(() => ({ ok: false as const, products: [] })),
  ]);

  // Current stock (WooCommerce) per SKU.
  const stockBySku = new Map<string, number>();
  for (const p of wooProductsRes.products) {
    if (p.sku && p.stock_quantity !== null && p.stock_quantity !== undefined) {
      stockBySku.set(p.sku, p.stock_quantity);
    }
  }

  // Demand per SKU over the last 90 days (Woo + ML).
  const skuUnits = new Map<
    string,
    { name: string; units: number; channels: Set<string> }
  >();
  for (const o of woo) {
    for (const li of o.line_items) {
      if (!li.sku) continue;
      const e = skuUnits.get(li.sku) ?? {
        name: li.name,
        units: 0,
        channels: new Set(),
      };
      e.units += li.quantity;
      e.channels.add("woo");
      skuUnits.set(li.sku, e);
    }
  }
  for (const o of ml) {
    for (const li of o.order_items) {
      const sku = String(li.item.seller_sku ?? "");
      if (!sku) continue;
      const e = skuUnits.get(sku) ?? {
        name: li.item.title,
        units: 0,
        channels: new Set(),
      };
      e.units += li.quantity;
      e.channels.add("ml");
      skuUnits.set(sku, e);
    }
  }

  const rows = Array.from(skuUnits.entries()).map(([sku, v]) => {
    const dailyAvg = v.units / WINDOW_DAYS;
    const stock = stockBySku.get(sku) ?? null;
    const forecast =
      stock !== null && stock > 0
        ? forecastStockout({
            stock,
            unitsSold: v.units,
            windowDays: WINDOW_DAYS,
          })
        : null;
    return {
      sku,
      name: v.name,
      channels: Array.from(v.channels),
      units: v.units,
      f30: Math.round(dailyAvg * 30),
      f60: Math.round(dailyAvg * 60),
      f90: Math.round(dailyAvg * 90),
      stock,
      daysToStockout:
        forecast && Number.isFinite(forecast.daysToStockoutMedian)
          ? Math.round(forecast.daysToStockoutMedian)
          : null,
      early:
        forecast && Number.isFinite(forecast.daysToStockoutEarly)
          ? Math.round(forecast.daysToStockoutEarly)
          : null,
      late:
        forecast && Number.isFinite(forecast.daysToStockoutLate)
          ? Math.round(forecast.daysToStockoutLate)
          : null,
      probStockout30d: forecast ? forecast.probStockout30d : null,
      smallSample: forecast ? forecast.unitsSold < 5 : false,
    };
  });

  // Sorts by stockout risk: those with a forecast (days) first, soonest on top.
  const top = [...rows]
    .sort((a, b) => {
      const da = a.daysToStockout ?? Number.POSITIVE_INFINITY;
      const db = b.daysToStockout ?? Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
      return b.units - a.units;
    })
    .slice(0, 30);

  const atRisk30 = rows.filter(
    (r) => r.probStockout30d !== null && r.probStockout30d >= 0.5,
  ).length;
  const withStock = rows.filter((r) => r.stock !== null).length;
  const totalUnits = rows.reduce((s, r) => s + r.units, 0);

  return (
    <>
      <PageHeader
        eyebrow="Logística › Forecast"
        title="Previsão de demanda e ruptura"
        description="Demanda projetada por média móvel (Woo + ML, 90d) e previsão bayesiana de ruptura de estoque (posterior Gamma) com intervalo de credibilidade 90%. Estoque atual do WooCommerce."
        meta={
          atRisk30 > 0 ? (
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> {atRisk30} em risco
              (30d)
            </Badge>
          ) : (
            <Badge variant="secondary">{top.length} SKUs no radar</Badge>
          )
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="SKUs com venda (90d)"
              valueText={rows.length.toLocaleString("pt-BR")}
              caption="Woo + ML"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Unidades vendidas (90d)"
              valueText={totalUnits.toLocaleString("pt-BR")}
              caption="soma de todos os SKUs"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Com estoque Woo"
              valueText={withStock.toLocaleString("pt-BR")}
              caption="stock_quantity presente"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Risco de ruptura (30d)"
              valueText={atRisk30.toLocaleString("pt-BR")}
              caption="P(ruptura ≤ 30d) ≥ 50%"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Demanda projetada e risco de ruptura"
        description="Ordenado por urgência de ruptura. Dias até ruptura mostra a mediana com o intervalo de credibilidade 90% (cedo–tarde); amostra pequena alarga o intervalo (honesto por construção)."
      >
        <Block padded={false} className="overflow-hidden">
          {top.length === 0 ? (
            <p className="p-12 text-center text-sm text-muted-foreground">
              Sem vendas suficientes nos últimos 90 dias.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">SKU</th>
                    <th className="px-4 py-2 font-medium">Produto</th>
                    <th className="px-4 py-2 text-right font-medium">
                      Vendas 90d
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      Estoque
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      Dias p/ ruptura
                    </th>
                    <th className="px-4 py-2 text-right font-medium">P(30d)</th>
                    <th className="px-4 py-2 text-right font-medium">
                      Forecast 30/60/90
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {top.map((row) => {
                    const risky =
                      row.probStockout30d !== null &&
                      row.probStockout30d >= 0.5;
                    return (
                      <tr
                        key={row.sku}
                        className={
                          risky
                            ? "border-b border-border/50 bg-destructive/5"
                            : "border-b border-border/50"
                        }
                      >
                        <td className="px-4 py-2 font-mono text-xs">
                          {row.sku}
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-2">
                          {row.name}
                          <span className="ml-2 inline-flex gap-1 align-middle">
                            {row.channels.map((c) => (
                              <Badge
                                key={c}
                                variant="outline"
                                className="text-[10px]"
                              >
                                {c}
                              </Badge>
                            ))}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs">
                          {row.units.toLocaleString("pt-BR")}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs">
                          {row.stock !== null ? (
                            row.stock.toLocaleString("pt-BR")
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs">
                          {row.daysToStockout !== null ? (
                            <span
                              className={
                                risky ? "font-medium text-destructive" : ""
                              }
                            >
                              {row.daysToStockout}
                              {row.early !== null && row.late !== null ? (
                                <span className="ml-1 text-[10px] text-muted-foreground">
                                  ({row.early}–{row.late})
                                </span>
                              ) : null}
                              {row.smallSample ? (
                                <span
                                  className="ml-1 text-[10px] text-muted-foreground"
                                  title="Amostra pequena"
                                >
                                  *
                                </span>
                              ) : null}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs">
                          {row.probStockout30d !== null ? (
                            <span
                              className={
                                risky ? "font-medium text-destructive" : ""
                              }
                            >
                              {(row.probStockout30d * 100).toFixed(0)}%
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular text-xs text-muted-foreground">
                          {row.f30} / {row.f60} / {row.f90}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
            Ruptura: posterior Gamma sobre a demanda diária bayesiano; dias até
            ruptura = estoque ÷ taxa, com intervalo 90%.
            {withStock === 0
              ? " Nenhum SKU vendido tem stock_quantity no WooCommerce: coluna de ruptura vazia (estoque não rastreado no Woo)."
              : " `*` marca amostra pequena (intervalo largo)."}
          </p>
        </Block>
      </Section>
    </>
  );
}
