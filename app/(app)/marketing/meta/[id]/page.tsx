import { ArrowLeft, Megaphone, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineChartView } from "@/components/charts";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCampaign } from "@/lib/integrations/meta/client";

export const metadata: Metadata = { title: "Campanha Meta Ads" };

interface Props {
  params: Promise<{ id: string }>;
}

export default async function MetaCampaignDetailPage({ params }: Props) {
  const { id } = await params;
  if (!id || id.length === 0) notFound();

  const result = await getCampaign(id)
    .then((c) => ({ ok: true as const, c }))
    .catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : "erro",
    }));

  if (!result.ok) {
    return (
      <>
        <PageHeader
          eyebrow={`Marketing › Meta › ${id}`}
          title="Campanha indisponível"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/marketing/meta" className="gap-1.5">
                <ArrowLeft className="size-4" aria-hidden /> Voltar
              </Link>
            </Button>
          }
          meta={
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> erro
            </Badge>
          }
        />
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["Meta Marketing API"]}
              message={result.error}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  const { c } = result;
  const i = c.insightsLast7d;

  return (
    <>
      <PageHeader
        eyebrow={`Marketing › Meta › ${c.id}`}
        title={c.name}
        description={`${c.objective ?? "sem objetivo declarado"} · ${c.ads.length} anúncios`}
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/marketing/meta" className="gap-1.5">
              <ArrowLeft className="size-4" aria-hidden /> Voltar
            </Link>
          </Button>
        }
        meta={
          <Badge variant="secondary" className="channel-meta gap-1.5">
            <Megaphone className="size-3.5" aria-hidden /> {c.status}
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Spend (7d)" value={brl(i.spend)} />
          <Kpi label="Impressões" value={fmt(i.impressions)} />
          <Kpi label="Cliques" value={fmt(i.clicks)} />
          <Kpi label="CTR" value={`${i.ctr.toFixed(2)}%`} />
          <Kpi label="CPM" value={brl(i.cpm)} />
          <Kpi label="Compras" value={fmt(i.conversions)} />
        </div>
      </Section>

      {c.insightsDaily.length > 0 ? (
        <Section title="Performance diária (7d)" className="pt-2">
          <Block>
            <LineChartView
              data={c.insightsDaily}
              xKey="date"
              series={[
                { key: "spend", label: "Spend (BRL)" },
                { key: "clicks", label: "Cliques" },
                { key: "conversions", label: "Compras" },
              ]}
              height={260}
            />
          </Block>
        </Section>
      ) : null}

      <Section title={`Anúncios (${c.ads.length})`} className="pt-2">
        {c.ads.length === 0 ? (
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["Meta Marketing API"]}
              message="Nenhum anúncio retornado para esta campanha."
              className="border-0 py-12"
            />
          </Block>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {c.ads.map((a) => {
              const img = a.creative?.image_url || a.creative?.thumbnail_url;
              return (
                <article
                  key={a.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-border bg-card"
                >
                  <div className="relative aspect-square overflow-hidden bg-muted">
                    {img ? (
                      <img
                        src={img}
                        alt={a.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                        sem criativo
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 p-3">
                    <h3 className="line-clamp-2 text-sm font-medium leading-tight">
                      {a.name}
                    </h3>
                    {a.creative?.title ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {a.creative.title}
                      </p>
                    ) : null}
                    <Badge
                      variant="outline"
                      className="mt-1 self-start text-[10px]"
                    >
                      {a.status}
                    </Badge>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Block>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </Block>
  );
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmt(n: number): string {
  return n.toLocaleString("pt-BR");
}
