import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { fmtBrl } from "@/lib/dashboard/sector-data";
import {
  listAllCampaigns,
  totalsAcross,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";

const CHANNEL_LABEL: Record<string, string> = {
  meta: "Meta Ads",
  google: "Google Ads",
  tiktok: "TikTok Ads",
  x: "X Ads",
};

/**
 * The Marketing sector panel: spend, reach, clicks, and performance per ad
 * channel. Fan-out over Meta/Google/TikTok/X (aggregate); only live
 * channels answer. No invented numbers — whatever is untraceable shows a dash.
 */
export async function MarketingDashboard() {
  const results = await listAllCampaigns().catch(() => []);
  const total = totalsAcross(results);
  const byChannel = totalsByChannel(results);
  const liveChannels = results.filter((r) => r.ok).length;
  const ctr =
    total.impressions > 0 ? (total.clicks / total.impressions) * 100 : null;

  const topCampaigns = results
    .flatMap((r) => r.campaigns.map((c) => ({ ...c, channel: r.channel })))
    .filter((c) => (c.spend_brl ?? 0) > 0)
    .sort((a, b) => (b.spend_brl ?? 0) - (a.spend_brl ?? 0))
    .slice(0, 8);

  return (
    <>
      <PageHeader
        eyebrow="Setor Marketing"
        title="Painel de Marketing"
        description="Investimento, alcance e desempenho dos canais de anúncios (Meta, Google, TikTok, X)."
        meta={
          <Badge variant="secondary" className="text-xs">
            {liveChannels}/{results.length || 4} canais vivos
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Investimento"
              valueText={fmtBrl(total.spend)}
              caption="gasto agregado nos canais"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Impressões"
              valueText={total.impressions.toLocaleString("pt-BR")}
              caption="alcance total"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Cliques"
              valueText={total.clicks.toLocaleString("pt-BR")}
              caption="engajamento"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="CTR médio"
              valueText={ctr !== null ? `${ctr.toFixed(2)}%` : "—"}
              caption={ctr !== null ? "cliques / impressões" : "sem dados"}
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Desempenho por canal"
        description="Cada canal com métricas reais; custo/ROAS aparecem só quando o provedor os expõe."
      >
        <Block padded={false} className="overflow-hidden">
          {byChannel.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhum canal de anúncios respondeu.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 text-right font-medium">
                      Campanhas
                    </th>
                    <th className="px-4 py-2 text-right font-medium">Gasto</th>
                    <th className="px-4 py-2 text-right font-medium">
                      Impressões
                    </th>
                    <th className="px-4 py-2 text-right font-medium">
                      Cliques
                    </th>
                    <th className="px-4 py-2 text-right font-medium">CTR</th>
                    <th className="px-4 py-2 text-right font-medium">ROAS</th>
                  </tr>
                </thead>
                <tbody>
                  {byChannel.map((c) => (
                    <tr key={c.channel} className="border-b border-border/50">
                      <td className="px-4 py-2 font-medium">
                        {CHANNEL_LABEL[c.channel] ?? c.channel}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.campaigns}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {fmtBrl(c.spend)}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.impressions.toLocaleString("pt-BR")}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.clicks.toLocaleString("pt-BR")}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.ctr !== null ? `${c.ctr.toFixed(2)}%` : "—"}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {c.roas !== null ? `${c.roas.toFixed(2)}×` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>

      <Section title="Campanhas por investimento" className="pt-2">
        <Block padded={false} className="overflow-hidden">
          {topCampaigns.length === 0 ? (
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
                    <th className="px-4 py-2 text-right font-medium">
                      Conversões
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {topCampaigns.map((c) => (
                    <tr
                      key={`${c.channel}-${c.id ?? c.name}`}
                      className="border-b border-border/50"
                    >
                      <td className="max-w-[280px] truncate px-4 py-2">
                        {c.name}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {CHANNEL_LABEL[c.channel] ?? c.channel}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {fmtBrl(c.spend_brl ?? 0)}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {(c.clicks ?? 0).toLocaleString("pt-BR")}
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
                        {(c.conversions ?? 0).toLocaleString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t border-border/50 p-3">
            <Link
              href="/marketing/creatives"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Testes A/B de criativos
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </Block>
      </Section>
    </>
  );
}
