import {
  ChartLineUp,
  CheckCircle,
  Megaphone,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  listAllCampaigns,
  totalsAcross,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";

export const metadata: Metadata = { title: "Marketing" };

const CHANNEL_LABEL: Record<string, { label: string; href: string }> = {
  meta: { label: "Meta", href: "/marketing/meta" },
  google: { label: "Google", href: "/marketing/google" },
  tiktok: { label: "TikTok", href: "/marketing/tiktok" },
  x: { label: "X", href: "/marketing/x" },
};

export default async function MarketingPage() {
  await connection();
  const results = await listAllCampaigns();
  const totals = totalsAcross(results);
  const byChannel = totalsByChannel(results);
  const okCount = results.filter((r) => r.ok).length;

  return (
    <>
      <PageHeader
        eyebrow="Tráfego pago"
        title="Marketing"
        description="Visão unificada de campanhas, gastos e ROAS dos quatro canais de mídia."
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
        actions={
          <Button asChild size="sm" variant="ghost">
            <Link href="/marketing/unified" className="gap-1.5">
              Ver visão unificada →
            </Link>
          </Button>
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
            label="Spend (7d)"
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
        title="Canais"
        description="Status de conexão e contribuição por canal."
      >
        <div className="grid gap-3 md:grid-cols-4">
          {results.map((r) => {
            const meta = CHANNEL_LABEL[r.channel];
            const tot = byChannel.find((t) => t.channel === r.channel);
            return (
              <Block key={r.channel}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Megaphone
                      className="size-4 text-muted-foreground"
                      aria-hidden
                    />
                    <p className="font-medium">{meta!.label}</p>
                  </div>
                  {r.ok ? (
                    <Badge variant="secondary" className="text-xs">
                      conectado
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">
                      pendente
                    </Badge>
                  )}
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight">
                  {tot ? fmtMoney(tot.spend) : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {tot
                    ? `${tot.campaigns} campanhas · ROAS ${tot.roas !== null ? `${tot.roas.toFixed(2)}x` : "—"}`
                    : "sem dados"}
                </p>
                <Button asChild size="sm" variant="ghost" className="mt-3 px-0">
                  <Link href={meta!.href}>Detalhes →</Link>
                </Button>
              </Block>
            );
          })}
        </div>
      </Section>

      <Section
        title="Próximos passos"
        description="Quando cada canal estiver conectado."
      >
        <Block>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link
                href="/marketing/unified"
                className="text-foreground hover:underline"
              >
                Visão unificada
              </Link>
              {": totais cross-canal + tabela de todas as campanhas."}
            </li>
            <li>
              <Link
                href="/marketing/roi"
                className="text-foreground hover:underline"
              >
                Eficiência & ROI
              </Link>
              {
                ": ROAS, CAC, CPC, CPM, taxa de conversão e saúde das campanhas."
              }
            </li>
            <li>
              <Link
                href="/marketing/creatives"
                className="text-foreground hover:underline"
              >
                A/B de criativos
              </Link>
              {
                ": comparação par-a-par com p-value (depende de creative-level endpoints)."
              }
            </li>
          </ul>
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
