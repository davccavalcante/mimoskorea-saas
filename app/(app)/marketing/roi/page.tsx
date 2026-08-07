import { Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import {
  listAllCampaigns,
  totalsAcross,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";

export const metadata: Metadata = { title: "Marketing · Eficiência & ROI" };

const CHANNEL_LABEL: Record<string, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  x: "X",
};

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtInt(n: number): string {
  return n.toLocaleString("pt-BR");
}

export default async function MarketingRoiPage() {
  await connection();
  const results = await listAllCampaigns();
  const channels = totalsByChannel(results);
  const totals = totalsAcross(results);
  const totalSpend = totals.spend;

  // Aggregate efficiency (derived from a real source; null when the denominator is 0).
  const cacTotal =
    totals.conversions > 0 ? totals.spend / totals.conversions : null;

  // Campaigns with spend, with per-campaign efficiency metrics.
  const campaigns = results
    .flatMap((r) =>
      r.campaigns.map((c) => {
        const spend = c.spend_brl ?? 0;
        const clicks = c.clicks ?? 0;
        const conv = c.conversions ?? 0;
        const impr = c.impressions ?? 0;
        return {
          id: c.id,
          name: c.name,
          channel: r.channel,
          spend,
          clicks,
          conv,
          impr,
          cpc: clicks > 0 ? spend / clicks : null,
          cac: conv > 0 ? spend / conv : null,
          ctr: impr > 0 ? (clicks / impr) * 100 : null,
        };
      }),
    )
    .filter((c) => c.spend > 0)
    .sort((a, b) => b.spend - a.spend);

  // Health: campaigns spending WITHOUT converting (money with no traceable return).
  const attention = campaigns.filter((c) => c.spend > 0 && c.conv === 0);

  return (
    <>
      <PageHeader
        eyebrow="Marketing › Eficiência"
        title="Eficiência & ROI"
        description="Retorno e custo de aquisição por canal e campanha (últimos 7 dias). CAC, CPC, CPM e taxa de conversão aparecem só quando o provedor expõe os denominadores."
      />

      {/* Aggregate efficiency KPIs */}
      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Investimento"
              valueText={fmtMoney(totals.spend)}
              caption={`${totals.campaigns} campanhas`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="ROAS agregado"
              valueText={
                totals.roas !== null ? `${totals.roas.toFixed(2)}×` : "—"
              }
              caption={`Receita ${fmtMoney(totals.revenue)}`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="CAC médio"
              valueText={cacTotal !== null ? fmtMoney(cacTotal) : "—"}
              caption={
                cacTotal !== null
                  ? "custo por conversão"
                  : "sem conversões rastreadas"
              }
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Conversões"
              valueText={fmtInt(totals.conversions)}
              caption={`${fmtInt(totals.clicks)} cliques`}
              size="md"
            />
          </Block>
        </div>
      </Section>

      {/* Per-channel efficiency matrix */}
      <Section
        title="Eficiência por canal"
        description="ROAS, CAC (custo/conversão), CPC, CPM, taxa de conversão e participação no investimento."
      >
        <Block padded={false} className="overflow-hidden">
          {channels.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhum canal de anúncios respondeu.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 text-right font-medium">ROAS</th>
                    <th className="px-4 py-2 text-right font-medium">CAC</th>
                    <th className="px-4 py-2 text-right font-medium">CPC</th>
                    <th className="px-4 py-2 text-right font-medium">CPM</th>
                    <th className="px-4 py-2 text-right font-medium">
                      Taxa conv.
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      Investimento
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      % do total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map((c) => {
                    const cac =
                      c.conversions > 0 ? c.spend / c.conversions : null;
                    const cpc = c.clicks > 0 ? c.spend / c.clicks : null;
                    const convRate =
                      c.clicks > 0 ? (c.conversions / c.clicks) * 100 : null;
                    const share =
                      totalSpend > 0 ? (c.spend / totalSpend) * 100 : 0;
                    return (
                      <tr key={c.channel} className="border-b border-border/50">
                        <td className="px-4 py-2 font-medium">
                          {CHANNEL_LABEL[c.channel] ?? c.channel}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {c.roas !== null ? (
                            <Badge
                              variant={
                                c.roas >= 1 ? "secondary" : "destructive"
                              }
                              className="num-tabular text-xs"
                            >
                              {c.roas.toFixed(2)}×
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {cac !== null ? fmtMoney(cac) : "—"}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {cpc !== null ? fmtMoney(cpc) : "—"}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {c.cpm !== null ? fmtMoney(c.cpm) : "—"}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {convRate !== null ? `${convRate.toFixed(2)}%` : "—"}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {fmtMoney(c.spend)}
                        </td>
                        <td className="px-4 py-2 text-right num-tabular">
                          {share.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>

      {/* Campaign health: efficiency alerts */}
      {attention.length > 0 ? (
        <Section
          title="Saúde das campanhas"
          description="Campanhas gastando sem conversão rastreada no período. Reavalie segmentação, criativo ou atribuição."
        >
          <Block className="border-destructive/40">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-destructive">
              <Warning className="size-4" aria-hidden />
              {attention.length} campanha(s) com gasto e 0 conversões
            </div>
            <ul className="flex flex-col gap-1.5">
              {attention.slice(0, 8).map((c) => (
                <li
                  key={`${c.channel}-${c.id}`}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {CHANNEL_LABEL[c.channel] ?? c.channel}
                    </span>
                  </span>
                  <span className="num-tabular shrink-0 text-muted-foreground">
                    {fmtMoney(c.spend)} · {fmtInt(c.clicks)} cliques
                  </span>
                </li>
              ))}
            </ul>
          </Block>
        </Section>
      ) : null}

      {/* Campaigns by efficiency */}
      <Section
        title="Campanhas por investimento"
        description="Todas as campanhas com gasto, com custo por clique (CPC) e por conversão (CAC)."
      >
        <Block padded={false} className="overflow-hidden">
          {campaigns.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhuma campanha com gasto no período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Campanha</th>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 text-right font-medium">Gasto</th>
                    <th className="px-4 py-2 text-right font-medium">
                      Cliques
                    </th>
                    <th className="px-4 py-2 text-right font-medium">Conv.</th>
                    <th className="px-4 py-2 text-right font-medium">CPC</th>
                    <th className="px-4 py-2 text-right font-medium">CAC</th>
                    <th className="px-4 py-2 text-right font-medium">CTR</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.slice(0, 20).map((c) => (
                    <tr
                      key={`${c.channel}-${c.id}`}
                      className="border-b border-border/50"
                    >
                      <td className="max-w-[260px] truncate px-4 py-2">
                        {c.name}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {CHANNEL_LABEL[c.channel] ?? c.channel}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {fmtMoney(c.spend)}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {fmtInt(c.clicks)}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.conv === 0 ? (
                          <span className="text-destructive">0</span>
                        ) : (
                          fmtInt(c.conv)
                        )}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.cpc !== null ? fmtMoney(c.cpc) : "—"}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.cac !== null ? fmtMoney(c.cac) : "—"}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.ctr !== null ? `${c.ctr.toFixed(2)}%` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>
    </>
  );
}
