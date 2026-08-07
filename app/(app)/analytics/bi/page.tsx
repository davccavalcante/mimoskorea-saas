import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { aggregateFinance } from "@/lib/finance/aggregate";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import {
  listAllCampaigns,
  totalsAcross,
} from "@/lib/integrations/marketing/aggregate";

export const metadata: Metadata = { title: "Business Intelligence" };

/**
 * Consolidated BI panel: a fixed responsive grid where each card
 * summarizes one domain (catalog, finance, ads).
 */
export default async function BiPage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [products, fin, campaigns] = await Promise.all([
    loadProductsSnapshot(),
    aggregateFinance({ since }),
    listAllCampaigns(),
  ]);
  const adsTotal = totalsAcross(campaigns);
  const activeChannels = campaigns.filter((c) => c.ok).length;

  return (
    <>
      <PageHeader
        eyebrow="Análise › BI"
        title="Painel de inteligência"
        description="Visão consolidada cross-domínio. Catálogo + financeiro + ads num único pulso."
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              SKUs ativos
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {products
                .filter((p) => p.desativado !== "S")
                .length.toLocaleString("pt-BR")}
            </p>
            <p className="text-xs text-muted-foreground">
              {products.length.toLocaleString("pt-BR")} totais no Linx
            </p>
          </Block>

          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Receita líquida 30d
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {fmtMoney(fin.totals.net_brl)}
            </p>
            <p className="text-xs text-muted-foreground">
              {fin.entries.length} lançamentos
            </p>
          </Block>

          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Spend ads 7d
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {fmtMoney(adsTotal.spend)}
            </p>
            <p className="text-xs text-muted-foreground">
              ROAS{" "}
              {adsTotal.roas !== null ? `${adsTotal.roas.toFixed(2)}x` : "—"}
            </p>
          </Block>

          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Canais ativos
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {activeChannels}
              <span className="text-base text-muted-foreground"> /4</span>
            </p>
            <p className="text-xs text-muted-foreground">
              canais de anúncios respondendo
            </p>
          </Block>
        </div>
      </Section>

      <Section
        title="Pulso por canal de venda"
        description="Vendas líquidas últimos 30d."
      >
        <Block padded={false} className="overflow-hidden">
          {Object.keys(fin.totals.by_channel).length === 0 ? (
            <p className="p-12 text-center text-sm text-muted-foreground">
              Sem vendas no período. Conecte canais para ver dados aqui.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {Object.entries(fin.totals.by_channel)
                .sort(([, a], [, b]) => b.net - a.net)
                .map(([channel, t]) => {
                  const max = Math.max(
                    ...Object.values(fin.totals.by_channel).map((v) => v.net),
                  );
                  const pct = max > 0 ? (t.net / max) * 100 : 0;
                  return (
                    <li
                      key={channel}
                      className="flex items-center gap-3 px-4 py-3 text-sm"
                    >
                      <span className="w-40 truncate font-medium">
                        {channel}
                      </span>
                      <div className="relative h-5 flex-1 overflow-hidden rounded bg-muted/30">
                        <div
                          className="absolute inset-y-0 left-0 bg-primary/80"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-32 text-right font-mono text-xs">
                        {fmtMoney(t.net)}
                      </span>
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px]"
                      >
                        {t.orders}
                      </Badge>
                    </li>
                  );
                })}
            </ul>
          )}
        </Block>
      </Section>
    </>
  );
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
