import type { Metadata } from "next";
import { connection } from "next/server";
import {
  AreaChartView,
  BarChartView,
  BubbleChartView,
  HeatmapGrid,
  LineChartView,
  PieChartView,
  RadarChartView,
} from "@/components/charts";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { aggregateFinance } from "@/lib/finance/aggregate";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import {
  listAllCampaigns,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";

export const metadata: Metadata = { title: "Galeria de gráficos" };

export default async function ChartsPage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);

  const [fin, ads, products] = await Promise.all([
    aggregateFinance({ since }).catch(() => null),
    listAllCampaigns().catch(() => []),
    loadProductsSnapshot().catch(() => []),
  ]);

  // ---- Line + area: daily revenue last 14d (real zeros when no data) ----
  const dailyRevenue = bucketByDay(fin?.entries ?? [], 14);
  // bucketByDay always returns 14 days; there is revenue to plot only when
  // some day has a real value (avoids a zeros chart disguised as data,
  // constitution #4).
  const hasRevenue = dailyRevenue.some((d) => d.bruto !== 0 || d.liquido !== 0);

  // ---- Bars: revenue per channel ----
  const channelTotals = Object.entries(fin?.totals.by_channel ?? {}).map(
    ([k, v]) => ({
      channel: k,
      bruto: v.gross,
      liquido: v.net,
    }),
  );

  // ---- Pie: SKUs por setor (top 6) ----
  const setorCounts = new Map<string, number>();
  for (const p of products) {
    const k = p.desc_setor || "—";
    setorCounts.set(k, (setorCounts.get(k) ?? 0) + 1);
  }
  const topSetores = [...setorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value]) => ({ name, value }));

  // ---- Radar: marketing per channel (5 normalized metrics) ----
  const adsByChannel = totalsByChannel(ads);
  const radarData = adsByChannel.map((c) => ({
    canal: c.channel,
    spend: clamp01(c.spend / 5000),
    impressoes: clamp01(c.impressions / 100_000),
    cliques: clamp01(c.clicks / 5_000),
    ctr: clamp01((c.ctr ?? 0) / 5),
    roas: clamp01((c.roas ?? 0) / 4),
  }));

  // ---- Bubble: campaigns (spend x clicks x conversions) ----
  const bubbleData = ads
    .flatMap((r) => r.campaigns)
    .filter((c) => (c.spend_brl ?? 0) > 0)
    .slice(0, 50)
    .map((c) => ({
      x: c.spend_brl ?? 0,
      y: c.clicks ?? 0,
      z: Math.max(10, c.conversions ?? 0),
    }));

  // ---- Heatmap: setor × marca top 5 × 5 ----
  const heatRows = topSetores.slice(0, 5).map((s) => s.name);
  const marcaCounts = new Map<string, number>();
  for (const p of products)
    marcaCounts.set(
      p.desc_marca || "—",
      (marcaCounts.get(p.desc_marca || "—") ?? 0) + 1,
    );
  const heatCols = [...marcaCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k]) => k);
  const heatData: Record<string, number> = {};
  let max = 0;
  for (const r of heatRows) {
    for (const c of heatCols) {
      const cnt = products.filter(
        (p) => (p.desc_setor || "—") === r && (p.desc_marca || "—") === c,
      ).length;
      heatData[`${r}-${c}`] = cnt;
      if (cnt > max) max = cnt;
    }
  }
  // normalize to 0..1
  for (const k of Object.keys(heatData))
    heatData[k] = max > 0 ? heatData[k]! / max : 0;

  return (
    <>
      <PageHeader
        eyebrow="Análise › Galeria"
        title="Galeria de gráficos"
        description="Gráficos de linha, área, barras, pizza, radar, bolhas e mapa de calor sobre dados reais de marketing, produtos e finanças."
      />

      <Section title="Linha · receita diária (14d)" className="pt-4">
        <Block>
          {hasRevenue ? (
            <LineChartView
              data={dailyRevenue}
              xKey="date"
              series={[
                { key: "bruto", label: "Bruto" },
                { key: "liquido", label: "Líquido" },
              ]}
            />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Sem dados financeiros.
            </p>
          )}
        </Block>
      </Section>

      <Section title="Área empilhada · receita diária (14d)" className="pt-2">
        <Block>
          {hasRevenue ? (
            <AreaChartView
              data={dailyRevenue}
              xKey="date"
              stacked
              series={[
                { key: "bruto", label: "Bruto" },
                { key: "liquido", label: "Líquido" },
              ]}
            />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Sem dados.
            </p>
          )}
        </Block>
      </Section>

      <Section title="Barras · receita por canal" className="pt-2">
        <Block>
          {channelTotals.length > 0 ? (
            <BarChartView
              data={channelTotals}
              xKey="channel"
              series={[
                { key: "bruto", label: "Bruto" },
                { key: "liquido", label: "Líquido" },
              ]}
            />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Sem dados.
            </p>
          )}
        </Block>
      </Section>

      <Section title="Pizza · SKUs Linx por setor (top 6)" className="pt-2">
        <Block>
          {topSetores.length > 0 ? (
            <PieChartView data={topSetores} />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Snapshot vazio.
            </p>
          )}
        </Block>
      </Section>

      <Section
        title="Radar · marketing cross-canal (normalizado)"
        className="pt-2"
      >
        <Block>
          {radarData.length > 0 ? (
            <RadarChartView
              data={radarData}
              axisKey="canal"
              series={[
                { key: "spend", label: "Spend" },
                { key: "impressoes", label: "Impressões" },
                { key: "cliques", label: "Cliques" },
                { key: "ctr", label: "CTR" },
                { key: "roas", label: "ROAS" },
              ]}
              height={300}
            />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Sem campanhas ativas.
            </p>
          )}
        </Block>
      </Section>

      <Section title="Bolhas · spend × cliques × conversões" className="pt-2">
        <Block>
          {bubbleData.length > 0 ? (
            <BubbleChartView
              data={bubbleData}
              xKey="x"
              yKey="y"
              zKey="z"
              name="Campanhas"
            />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Sem campanhas com spend.
            </p>
          )}
        </Block>
      </Section>

      <Section title="Heatmap · setor × marca (catálogo Linx)" className="pt-2">
        <Block>
          {heatRows.length > 0 && heatCols.length > 0 ? (
            <HeatmapGrid rows={heatRows} cols={heatCols} data={heatData} />
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Snapshot vazio.
            </p>
          )}
        </Block>
      </Section>
    </>
  );
}

interface FinanceEntry {
  date: string;
  channel: string;
  gross_brl: number;
  net_brl: number;
}
function bucketByDay(entries: FinanceEntry[], lastNDays: number) {
  const buckets = new Map<
    string,
    { date: string; bruto: number; liquido: number }
  >();
  for (let i = lastNDays - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86_400_000);
    const k = d.toISOString().slice(0, 10);
    buckets.set(k, { date: k.slice(5), bruto: 0, liquido: 0 });
  }
  for (const e of entries) {
    const k = e.date.slice(0, 10);
    const b = buckets.get(k);
    if (!b) continue;
    b.bruto += e.gross_brl;
    b.liquido += e.net_brl;
  }
  return [...buckets.values()];
}

function clamp01(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  if (n > 1) return 1;
  return n;
}
