import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { listConversations } from "@/lib/ai/history";
import { findCurvaAGaps } from "@/lib/analytics/curva-gap";
import { fmtBrl } from "@/lib/dashboard/sector-data";
import { aggregateFinance } from "@/lib/finance/aggregate";
import { loadProductsSnapshotMeta } from "@/lib/integrations/linx/snapshot";

export const metadata: Metadata = { title: "Análise" };

const links = [
  {
    href: "/analytics/bi",
    title: "Painel BI",
    desc: "KPIs cross-domínio + pulso de receita líquida por canal.",
  },
  {
    href: "/analytics/curva-gap",
    title: "Campeões invisíveis",
    desc: "Curva A do ERP (alto giro) ainda não publicados na Woo.",
  },
  {
    href: "/analytics/reports",
    title: "Construtor de relatórios",
    desc: "Métrica × dimensão × período; filtros preservados na URL.",
  },
  {
    href: "/analytics/charts",
    title: "Galeria de gráficos",
    desc: "Linha, área, barras, pizza sobre dados reais (Recharts).",
  },
  {
    href: "/analytics/predictive",
    title: "Cenários preditivos",
    desc: "Projeção 30/60/90d (pessimista/base/otimista).",
  },
  {
    href: "/analytics/nhe",
    title: "Observabilidade NHE",
    desc: "Provedores, failover, custo do dia, ferramentas HIM acionadas.",
  },
  {
    href: "/analytics/nhe/conversations",
    title: "Conversas NHE",
    desc: "Histórico de threads persistidas do assistente.",
  },
];

export default async function AnalyticsPage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [meta, gap, fin, conversations] = await Promise.all([
    loadProductsSnapshotMeta(),
    findCurvaAGaps().catch(() => null),
    aggregateFinance({ since }).catch(() => null),
    listConversations(50).catch(() => []),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Inteligência analítica"
        title="Análise"
        description="BI consolidado, insight de sortimento, projeções preditivas, relatórios e a observabilidade do assistente NHE."
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="SKUs no catálogo"
              valueText={meta ? meta.rowCount.toLocaleString("pt-BR") : "—"}
              caption="snapshot Linx"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Campeões invisíveis"
              valueText={
                gap?.mappable
                  ? gap.invisible_count.toLocaleString("pt-BR")
                  : "—"
              }
              caption={
                !gap
                  ? "Woo indisponível"
                  : gap.mappable
                    ? `${gap.invisible_pct.toFixed(0)}% da curva A fora da Woo`
                    : "Cruzamento indisponível (mapa SKU)"
              }
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Receita líquida (30d)"
              valueText={fin ? fmtBrl(fin.totals.net_brl) : "—"}
              caption="cross-canal"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Conversas NHE"
              valueText={conversations.length.toLocaleString("pt-BR")}
              caption="threads persistidas"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Áreas"
        description="Módulos de inteligência analítica."
        className="pt-2"
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="block focus:outline-none"
            >
              <Block className="h-full transition hover:border-foreground/40">
                <h3 className="text-sm font-semibold tracking-tight">
                  {l.title}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{l.desc}</p>
              </Block>
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
