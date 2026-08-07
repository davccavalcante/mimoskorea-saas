import type { Metadata } from "next";
import { connection } from "next/server";
import { BarChartView, PieChartView } from "@/components/charts";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { aggregateFinance } from "@/lib/finance/aggregate";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import {
  listAllCampaigns,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";
import { ReportExport, type ReportRow } from "./report-export";

export const metadata: Metadata = { title: "Relatórios customizados" };

interface Props {
  searchParams: Promise<{
    metric?: string;
    dimension?: string;
    range?: string;
  }>;
}

const METRICS = [
  "gross_brl",
  "net_brl",
  "orders",
  "spend_brl",
  "roas",
  "sku_count",
] as const;
const DIMENSIONS = ["channel", "category", "period"] as const;
const RANGES = ["7d", "30d", "90d"] as const;

type Metric = (typeof METRICS)[number];
type Dimension = (typeof DIMENSIONS)[number];
type Range = (typeof RANGES)[number];

/** pt-BR labels (the UI never shows the code identifiers). */
const METRIC_LABEL: Record<Metric, string> = {
  gross_brl: "Receita bruta (R$)",
  net_brl: "Receita líquida (R$)",
  orders: "Pedidos",
  spend_brl: "Investimento em ads (R$)",
  roas: "ROAS",
  sku_count: "SKUs no catálogo",
};
const DIMENSION_LABEL: Record<Dimension, string> = {
  channel: "Canal",
  category: "Categoria (setor Linx)",
  period: "Período (por dia)",
};
const RANGE_LABEL: Record<Range, string> = {
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  "90d": "Últimos 90 dias",
};

/**
 * Honest matrix of supported combinations. Each dimension only offers the
 * metrics with a real source in that breakdown: channel crosses finance
 * (Woo+ML) and ads (Meta/Google); category only exists in the Linx catalog
 * (SKU count); period is the finance daily bucket. Combinations outside this
 * are not computed (avoids showing one metric's number under another's
 * label, #4).
 */
const VALID_METRICS: Record<Dimension, Metric[]> = {
  channel: ["gross_brl", "net_brl", "orders", "spend_brl", "roas"],
  category: ["sku_count"],
  period: ["gross_brl", "net_brl", "orders"],
};

export default async function CustomReportsPage({ searchParams }: Props) {
  await connection();
  const sp = await searchParams;
  const metric: Metric = (METRICS as readonly string[]).includes(
    sp.metric ?? "",
  )
    ? (sp.metric as Metric)
    : "gross_brl";
  const dimension: Dimension = (DIMENSIONS as readonly string[]).includes(
    sp.dimension ?? "",
  )
    ? (sp.dimension as Dimension)
    : "channel";
  const range: Range = (RANGES as readonly string[]).includes(sp.range ?? "")
    ? (sp.range as Range)
    : "30d";

  const supported = VALID_METRICS[dimension].includes(metric);

  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const since = new Date(Date.now() - days * 86_400_000);

  const [fin, ads, products] = supported
    ? await Promise.all([
        aggregateFinance({ since }).catch(() => null),
        listAllCampaigns().catch(() => []),
        loadProductsSnapshot().catch(() => []),
      ])
    : [null, [], []];

  const rawRows = supported
    ? computeRows({ fin, ads, products, metric, dimension })
    : [];
  const total = rawRows.reduce((s, r) => s + r.value, 0);
  const rows: ReportRow[] = rawRows.map((r) => ({
    ...r,
    pct: total > 0 ? (r.value / total) * 100 : 0,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Análise › Relatórios"
        title="Construtor de relatórios"
        description="Combine métrica × dimensão × período. A URL preserva os filtros: copie para compartilhar."
        meta={<Badge variant="outline">{rows.length} grupos</Badge>}
        actions={
          <ReportExport
            rows={rows}
            metricLabel={METRIC_LABEL[metric]}
            dimensionLabel={DIMENSION_LABEL[dimension]}
            rangeLabel={RANGE_LABEL[range]}
          />
        }
      />

      <Section title="Filtros" className="pt-4">
        <Block>
          <form className="grid gap-3 md:grid-cols-4">
            <SelectField
              name="metric"
              label="Métrica"
              value={metric}
              options={METRICS}
              labels={METRIC_LABEL}
            />
            <SelectField
              name="dimension"
              label="Dimensão"
              value={dimension}
              options={DIMENSIONS}
              labels={DIMENSION_LABEL}
            />
            <SelectField
              name="range"
              label="Período"
              value={range}
              options={RANGES}
              labels={RANGE_LABEL}
            />
            <div className="flex items-end">
              <button
                type="submit"
                className="h-9 w-full rounded-md bg-foreground px-3 text-sm font-medium text-background hover:bg-foreground/90"
              >
                Aplicar
              </button>
            </div>
          </form>
        </Block>
      </Section>

      {!supported ? (
        <Section title="Resultado" className="pt-2">
          <Block className="space-y-2">
            <p className="text-sm font-medium">Combinação não suportada</p>
            <p className="text-sm text-muted-foreground">
              A dimensão <strong>{DIMENSION_LABEL[dimension]}</strong> não cruza
              com a métrica <strong>{METRIC_LABEL[metric]}</strong> por falta de
              fonte real nessa quebra. Para não exibir um número de uma métrica
              sob o rótulo de outra, o resultado não é calculado.
            </p>
            <p className="text-sm text-muted-foreground">
              Métricas disponíveis para{" "}
              <strong>{DIMENSION_LABEL[dimension]}</strong>:{" "}
              {VALID_METRICS[dimension].map((m) => METRIC_LABEL[m]).join(", ")}.
            </p>
          </Block>
        </Section>
      ) : (
        <Section title="Resultado" className="pt-2">
          <div className="grid gap-3 md:grid-cols-2">
            <Block>
              {rows.length > 0 ? (
                <BarChartView
                  data={rows.map((r) => ({ k: r.key, value: r.value }))}
                  xKey="k"
                  series={[{ key: "value", label: METRIC_LABEL[metric] }]}
                  layout="vertical"
                />
              ) : (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Sem dados no período para esta combinação.
                </p>
              )}
            </Block>
            <Block>
              {rows.length > 0 ? (
                <PieChartView
                  data={rows.map((r) => ({ name: r.key, value: r.value }))}
                />
              ) : (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Sem dados no período para esta combinação.
                </p>
              )}
            </Block>
          </div>
          <Block padded={false} className="mt-3 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">
                    {DIMENSION_LABEL[dimension]}
                  </th>
                  <th className="px-4 py-2 font-medium text-right">
                    {METRIC_LABEL[metric]}
                  </th>
                  <th className="px-4 py-2 font-medium text-right">
                    % do total
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-b border-border/50">
                    <td className="px-4 py-2">{r.key}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {fmt(r.value, metric)}
                    </td>
                    <td className="px-4 py-2 text-right text-xs text-muted-foreground">
                      {r.pct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>
        </Section>
      )}
    </>
  );
}

function SelectField({
  name,
  label,
  value,
  options,
  labels,
}: {
  name: string;
  label: string;
  value: string;
  options: readonly string[];
  labels: Record<string, string>;
}) {
  return (
    <div>
      <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <select
        name={name}
        defaultValue={value}
        className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {labels[o] ?? o}
          </option>
        ))}
      </select>
    </div>
  );
}

interface ComputeArgs {
  fin: Awaited<ReturnType<typeof aggregateFinance>> | null;
  ads: Awaited<ReturnType<typeof listAllCampaigns>>;
  products: Awaited<ReturnType<typeof loadProductsSnapshot>>;
  metric: Metric;
  dimension: Dimension;
}
function computeRows(a: ComputeArgs): { key: string; value: number }[] {
  const adsByChannel = totalsByChannel(a.ads);
  if (a.dimension === "channel") {
    if (a.metric === "spend_brl" || a.metric === "roas") {
      return adsByChannel.map((c) => ({
        key: c.channel,
        value: a.metric === "roas" ? (c.roas ?? 0) : c.spend,
      }));
    }
    // gross_brl | net_brl | orders (sku_count is not valid for channel).
    if (!a.fin) return [];
    return Object.entries(a.fin.totals.by_channel).map(([k, v]) => ({
      key: k,
      value:
        a.metric === "orders"
          ? v.orders
          : a.metric === "net_brl"
            ? v.net
            : v.gross,
    }));
  }
  if (a.dimension === "category") {
    // Only sku_count is valid: count per sector of the Linx catalog (top 12).
    const setor = new Map<string, number>();
    for (const p of a.products)
      setor.set(p.desc_setor || "—", (setor.get(p.desc_setor || "—") ?? 0) + 1);
    return [...setor.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 12)
      .map(([k, v]) => ({ key: k, value: v }));
  }
  // dimension === 'period' -> bucket per day (limit 14). gross_brl | net_brl | orders.
  if (!a.fin) return [];
  const buckets = new Map<string, number>();
  for (const e of a.fin.entries) {
    const d = e.date.slice(0, 10);
    const v =
      a.metric === "orders"
        ? 1
        : a.metric === "net_brl"
          ? e.net_brl
          : e.gross_brl;
    buckets.set(d, (buckets.get(d) ?? 0) + v);
  }
  return [...buckets.entries()]
    .sort()
    .slice(-14)
    .map(([k, v]) => ({ key: k.slice(5), value: v }));
}

function fmt(n: number, metric: Metric): string {
  // Counts are integers; monetary/ratio metrics keep 2 decimals so a column
  // never mixes "345,62" with "2.066" (which reads as an integer).
  if (metric === "orders" || metric === "sku_count")
    return n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
