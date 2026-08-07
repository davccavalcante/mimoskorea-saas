import { Trophy, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { type AbResult, compareCtr } from "@/lib/analytics/ab-test";
import { type AdCreativeRow, listAds } from "@/lib/integrations/meta/client";

export const metadata: Metadata = { title: "Marketing · Criativos / A/B" };

interface AbPair {
  campaignName: string;
  a: AdCreativeRow;
  b: AdCreativeRow;
  result: AbResult;
}

/**
 * Meta creative A/B: for each campaign with 2+ ads with impressions, compares
 * the pair with the largest sample (two-proportion z-test on CTR, 30d). A
 * winner is only shown at 95% significance; no sample, no verdict
 * (constitution #4).
 */
export default async function MarketingCreativesPage() {
  await connection();
  const adsResult = await listAds()
    .then((ads) => ({ ok: true as const, ads }))
    .catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : "erro",
    }));

  if (!adsResult.ok) {
    return (
      <>
        <PageHeader
          eyebrow="Marketing › Criativos"
          title="A/B de criativos"
          description="Comparação par-a-par com p-value e winner por CTR (Meta, últimos 30 dias)."
          meta={
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> Meta indisponível
            </Badge>
          }
        />
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["Meta Ads"]}
              message={`Não foi possível ler os criativos do Meta: ${adsResult.error.slice(0, 200)}`}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  const ads = adsResult.ads;
  const withSample = ads.filter((ad) => ad.impressions > 0);

  // A/B pairs: per campaign, the 2 ads with the most impressions.
  const byCampaign = new Map<string, AdCreativeRow[]>();
  for (const ad of withSample) {
    const list = byCampaign.get(ad.campaignName) ?? [];
    list.push(ad);
    byCampaign.set(ad.campaignName, list);
  }
  const pairs: AbPair[] = [];
  for (const [campaignName, list] of byCampaign) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((x, y) => y.impressions - x.impressions);
    const a = sorted[0]!;
    const b = sorted[1]!;
    const result = compareCtr(
      { clicks: a.clicks, impressions: a.impressions },
      { clicks: b.clicks, impressions: b.impressions },
    );
    if (result) pairs.push({ campaignName, a, b, result });
  }

  return (
    <>
      <PageHeader
        eyebrow="Marketing › Criativos"
        title="A/B de criativos"
        description="Comparação par-a-par com p-value e winner por CTR (Meta, últimos 30 dias)."
        meta={
          <Badge variant="secondary" className="gap-1.5">
            {ads.length} criativos · {pairs.length} pares A/B
          </Badge>
        }
      />

      {pairs.length > 0 ? (
        <Section
          title="Pares A/B por campanha"
          description="Os 2 criativos com mais amostra de cada campanha. Winner exige significância a 95% (z-test de duas proporções)."
        >
          <div className="grid gap-3 lg:grid-cols-2">
            {pairs.map((pair) => (
              <AbPairCard
                key={`${pair.campaignName}-${pair.a.id}`}
                pair={pair}
              />
            ))}
          </div>
        </Section>
      ) : (
        <Section className="pt-4">
          <Block>
            <p className="text-sm text-muted-foreground">
              Nenhuma campanha com 2 ou mais criativos com impressões nos
              últimos 30 dias. O A/B aparece automaticamente quando houver
              amostra.
            </p>
          </Block>
        </Section>
      )}

      <Section
        title="Todos os criativos"
        description="Ads do Meta com métricas dos últimos 30 dias."
      >
        <Block padded={false} className="overflow-hidden">
          {ads.length === 0 ? (
            <IntegrationEmpty
              channels={["Meta Ads"]}
              message="A conta não retornou ads. Verifique campanhas ativas no Gerenciador de Anúncios."
              className="border-0 py-12"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Criativo</th>
                    <th className="px-4 py-2 font-medium">Campanha</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium text-right">
                      Impressões
                    </th>
                    <th className="px-4 py-2 font-medium text-right">
                      Cliques
                    </th>
                    <th className="px-4 py-2 font-medium text-right">CTR</th>
                    <th className="px-4 py-2 font-medium text-right">Spend</th>
                  </tr>
                </thead>
                <tbody>
                  {ads.map((ad) => (
                    <tr key={ad.id} className="border-b border-border/50">
                      <td
                        className="max-w-64 truncate px-4 py-2 font-medium"
                        title={ad.title ?? ad.name}
                      >
                        {ad.name}
                      </td>
                      <td className="max-w-48 truncate px-4 py-2 text-xs text-muted-foreground">
                        {ad.campaignName}
                      </td>
                      <td className="px-4 py-2">
                        <Badge
                          variant={
                            ad.status === "ACTIVE" ? "secondary" : "outline"
                          }
                          className="text-xs"
                        >
                          {ad.status.toLowerCase()}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtInt(ad.impressions)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtInt(ad.clicks)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtCtr(ad.clicks, ad.impressions)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {fmtMoney(ad.spendBrl)}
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

function AbPairCard({ pair }: { pair: AbPair }) {
  const { a, b, result } = pair;
  return (
    <Block>
      <p
        className="truncate text-[11px] uppercase tracking-wider text-muted-foreground"
        title={pair.campaignName}
      >
        {pair.campaignName}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <CreativeSide
          label="A"
          ad={a}
          ctr={result.ctrA}
          winner={result.winner === "a"}
        />
        <CreativeSide
          label="B"
          ad={b}
          ctr={result.ctrB}
          winner={result.winner === "b"}
        />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        p-value {result.pValue < 0.001 ? "< 0.001" : result.pValue.toFixed(3)} ·{" "}
        {result.significant
          ? "diferença significante a 95%"
          : "sem significância estatística (amostra insuficiente para veredicto)"}
      </p>
    </Block>
  );
}

function CreativeSide({
  label,
  ad,
  ctr,
  winner,
}: {
  label: string;
  ad: AdCreativeRow;
  ctr: number;
  winner: boolean;
}) {
  return (
    <div
      className={
        winner
          ? "rounded-md border border-success bg-success/10 p-2"
          : "rounded-md border border-border p-2"
      }
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-semibold uppercase text-muted-foreground">
          {label}
        </span>
        {winner ? (
          <Badge variant="outline" className="gap-1 border-success text-xs">
            <Trophy className="size-3" aria-hidden /> winner
          </Badge>
        ) : null}
      </div>
      <p className="mt-1 truncate text-xs font-medium" title={ad.name}>
        {ad.name}
      </p>
      <p className="mt-1 font-mono text-lg font-semibold">
        {(ctr * 100).toFixed(2)}%
      </p>
      <p className="text-[10px] text-muted-foreground">
        {fmtInt(ad.clicks)} cliques / {fmtInt(ad.impressions)} impressões
      </p>
    </div>
  );
}

function fmtInt(n: number): string {
  return n.toLocaleString("pt-BR");
}
function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtCtr(clicks: number, impressions: number): string {
  return impressions > 0
    ? `${((clicks / impressions) * 100).toFixed(2)}%`
    : "0%";
}
