import {
  ArrowRight,
  ChartBar,
  ChartLine,
  Sparkle,
  TrendUp,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { findCurvaAGaps } from "@/lib/analytics/curva-gap";
import {
  fetchOrders,
  fmtBrl,
  isCancelled,
  isPaid,
} from "@/lib/dashboard/sector-data";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import {
  listAllCampaigns,
  totalsAcross,
} from "@/lib/integrations/marketing/aggregate";

/**
 * The Analytics sector panel: a cross-read of every domain (catalog, sales,
 * marketing) + the "invisible champions" insight (Linx curve-A items absent
 * from the Woo storefront). Read-only by nature; configures nothing.
 */
export async function AnaliseDashboard() {
  const [orders, campaigns, snapshot, curvaGap] = await Promise.all([
    fetchOrders(30),
    listAllCampaigns().catch(() => []),
    loadProductsSnapshot().catch(() => []),
    findCurvaAGaps().catch(() => null),
  ]);
  const active = orders.filter((o) => !isCancelled(o));
  const revenue = active.filter(isPaid).reduce((s, o) => s + o.totalBrl, 0);
  const adTotals = totalsAcross(campaigns);
  const roas = adTotals.spend > 0 ? revenue / adTotals.spend : null;

  return (
    <>
      <PageHeader
        eyebrow="Setor Análise"
        title="Painel de Análise"
        description="Leitura cruzada de catálogo, vendas e marketing. Insights e relatórios do negócio."
        meta={
          <Badge variant="secondary" className="text-xs">
            visão cross-canal
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="SKUs no catálogo"
              valueText={snapshot.length.toLocaleString("pt-BR")}
              caption="cadastro Linx"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Pedidos (30d)"
              valueText={active.length.toLocaleString("pt-BR")}
              caption="Woo + ML"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Receita paga (30d)"
              valueText={fmtBrl(revenue)}
              caption="pedidos confirmados"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="ROAS agregado"
              valueText={roas !== null ? `${roas.toFixed(2)}×` : "—"}
              caption={roas !== null ? "receita 30d / ads" : "sem ads vivos"}
              size="md"
            />
          </Block>
        </div>
      </Section>

      {/* INVISIBLE CHAMPIONS (curva-gap) */}
      <Section
        title="Campeões invisíveis"
        description="Produtos curva-A no ERP Linx que NÃO estão publicados na vitrine WooCommerce (venda potencial perdida)."
      >
        <Block>
          {!curvaGap?.woo_available ? (
            <p className="text-sm text-muted-foreground">
              Cruzamento indisponível: a WooCommerce não respondeu para validar
              a publicação.
            </p>
          ) : !curvaGap.mappable ? (
            <p className="text-sm text-muted-foreground">
              Cruzamento indisponível: os SKUs da Woo (slugs próprios) não casam
              com os códigos do Linx (0 de {curvaGap.woo_sku_count}). Requer um
              mapa SKU para cod_produto. Ver{" "}
              <Link
                href="/analytics/curva-gap"
                className="font-medium text-foreground hover:underline"
              >
                Campeões invisíveis
              </Link>
              .
            </p>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <span>
                  <span className="text-2xl font-semibold num-tabular">
                    {curvaGap.invisible_count}
                  </span>{" "}
                  <span className="text-muted-foreground">invisíveis</span>
                </span>
                <span className="text-muted-foreground">
                  de {curvaGap.total_curva_a} campeões (
                  {curvaGap.invisible_pct.toFixed(1)}% fora da vitrine)
                </span>
                <span className="text-muted-foreground">
                  {curvaGap.visible_count} já publicados
                </span>
              </div>
              {curvaGap.rows.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {curvaGap.rows.slice(0, 12).map((r) => (
                    <Badge
                      key={r.cod_produto}
                      variant="outline"
                      className="max-w-[220px] truncate text-[11px]"
                    >
                      {r.nome}
                    </Badge>
                  ))}
                  {curvaGap.rows.length > 12 ? (
                    <span className="self-center text-[11px] text-muted-foreground">
                      +{curvaGap.rows.length - 12} outros
                    </span>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Todos os campeões estão publicados. Ótimo.
                </p>
              )}
              <div className="mt-3">
                <Link
                  href="/analytics/curva-gap"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                >
                  Ver análise completa
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </>
          )}
        </Block>
      </Section>

      <Section title="Ferramentas de análise" className="pt-2">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <ToolLink
            href="/analytics/bi"
            icon={ChartBar}
            label="BI"
            desc="Painel analítico."
          />
          <ToolLink
            href="/analytics/predictive"
            icon={TrendUp}
            label="Preditivo"
            desc="Previsões e tendências."
          />
          <ToolLink
            href="/analytics/reports"
            icon={ChartLine}
            label="Relatórios"
            desc="Relatórios do negócio."
          />
          <ToolLink
            href="/analytics/nhe"
            icon={Sparkle}
            label="Assistente NHE"
            desc="Pergunte sobre os dados."
          />
        </div>
      </Section>
    </>
  );
}

function ToolLink({
  href,
  icon: Icon,
  label,
  desc,
}: {
  href: string;
  icon: typeof ChartLine;
  label: string;
  desc: string;
}) {
  return (
    <Link href={href} className="block focus:outline-none">
      <Block className="flex h-full items-start gap-3 transition hover:border-foreground/40">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="flex flex-col">
          <span className="flex items-center gap-1 text-sm font-semibold">
            {label}
            <ArrowRight className="size-3 text-muted-foreground" aria-hidden />
          </span>
          <span className="text-xs text-muted-foreground">{desc}</span>
        </div>
      </Block>
    </Link>
  );
}
