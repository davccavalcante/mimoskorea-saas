import {
  ChartLineUp,
  CheckCircle,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { CampaignsTable } from "@/components/marketing/campaigns-table";
import { Badge } from "@/components/ui/badge";
import {
  listAllCampaigns,
  totalsAcross,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";

export const metadata: Metadata = { title: "Marketing · Visão unificada" };

const CHANNEL_LABEL: Record<string, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  x: "X",
};

export default async function MarketingUnifiedPage() {
  await connection();
  const results = await listAllCampaigns();
  const totals = totalsAcross(results);
  const byChannel = totalsByChannel(results);
  const allCampaigns = results.flatMap((r) => r.campaigns);

  const okCount = results.filter((r) => r.ok).length;
  return (
    <>
      <PageHeader
        eyebrow="Marketing › Unificada"
        title="Visão consolidada cross-canal"
        description="Spend, ROAS, CTR e conversões somados de Meta, Google, TikTok e X (últimos 7 dias)."
        meta={
          okCount === 4 ? (
            <Badge variant="secondary" className="gap-1.5">
              <CheckCircle className="size-3.5" aria-hidden /> 4/4 canais
              conectados
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> {okCount}/4 canais
              conectados
            </Badge>
          )
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Kpi
            icon={
              <ChartLineUp
                className="size-5 text-muted-foreground"
                aria-hidden
              />
            }
            label="Spend total"
            value={fmtMoney(totals.spend)}
            note={`${totals.campaigns} campanhas`}
          />
          <Kpi
            label="ROAS médio"
            value={totals.roas !== null ? `${totals.roas.toFixed(2)}x` : "—"}
            note={`Receita ${fmtMoney(totals.revenue)}`}
          />
          <Kpi
            label="CTR médio"
            value={totals.ctr !== null ? `${totals.ctr.toFixed(2)}%` : "—"}
            note={`${fmtInt(totals.clicks)} cliques`}
          />
          <Kpi
            label="Conversões"
            value={fmtInt(totals.conversions)}
            note={`${fmtInt(totals.impressions)} impressões`}
          />
        </div>
      </Section>

      <Section
        title="Por canal"
        description="Métricas agregadas por origem de tráfego."
      >
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Canal</th>
                  <th className="px-4 py-2 font-medium text-right">
                    Campanhas
                  </th>
                  <th className="px-4 py-2 font-medium text-right">Spend</th>
                  <th className="px-4 py-2 font-medium text-right">Receita</th>
                  <th className="px-4 py-2 font-medium text-right">ROAS</th>
                  <th className="px-4 py-2 font-medium text-right">CTR</th>
                  <th className="px-4 py-2 font-medium text-right">Conv.</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {byChannel.map((c) => {
                  const r = results.find((res) => res.channel === c.channel)!;
                  return (
                    <tr key={c.channel} className="border-b border-border/50">
                      <td className="px-4 py-2 font-medium">
                        {CHANNEL_LABEL[c.channel]}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {c.campaigns}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtMoney(c.spend)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtMoney(c.revenue)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {c.roas !== null ? `${c.roas.toFixed(2)}x` : "—"}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {c.ctr !== null ? `${c.ctr.toFixed(2)}%` : "—"}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtInt(c.conversions)}
                      </td>
                      <td className="px-4 py-2">
                        {r.ok ? (
                          <Badge variant="secondary" className="text-xs">
                            conectado
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs">
                            indisponível
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Block>
      </Section>

      <Section
        title="Todas as campanhas"
        description="Concatenadas dos 4 canais."
      >
        <Block padded={false} className="overflow-hidden">
          <CampaignsTable
            campaigns={allCampaigns}
            emptyChannels={["Meta", "Google Ads", "TikTok", "X"]}
            emptyMessage="Nenhum canal conectado. Configure ao menos um conjunto de credenciais."
          />
        </Block>
      </Section>
    </>
  );
}

function Kpi({
  icon,
  label,
  value,
  note,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <Block>
      <div className="flex items-start gap-3">
        {icon}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
      </div>
    </Block>
  );
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtInt(n: number): string {
  return n.toLocaleString("pt-BR");
}
