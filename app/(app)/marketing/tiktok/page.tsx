import { Megaphone, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { CampaignsTable } from "@/components/marketing/campaigns-table";
import { Badge } from "@/components/ui/badge";
import { listCampaigns } from "@/lib/integrations/tiktok-ads/client";

export const metadata: Metadata = { title: "TikTok Ads · Marketing" };

export default async function MarketingTikTokPage() {
  await connection();
  const result = await listCampaigns()
    .then((campaigns) => ({ ok: true as const, campaigns }))
    .catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : "erro",
    }));

  return (
    <>
      <PageHeader
        eyebrow="Marketing › TikTok"
        title="TikTok Ads"
        description="Marketing API v1.3. Campanhas + métricas dos últimos 7 dias. Métricas em USD (conversão BRL fora do MVP)."
        meta={
          result.ok ? (
            <Badge
              variant="secondary"
              className="gap-1.5 bg-foreground text-background"
            >
              <Megaphone className="size-3.5" aria-hidden />{" "}
              {result.campaigns.length} campanhas
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> Aguardando integração
            </Badge>
          )
        }
      />
      <Section className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <CampaignsTable
            campaigns={result.ok ? result.campaigns : []}
            emptyChannels={["TikTok Marketing API"]}
            emptyMessage={
              result.ok
                ? "Nenhuma campanha retornada na janela de 7 dias."
                : `Credenciais TikTok ausentes. Configure TIKTOK_ADS_ACCESS_TOKEN + TIKTOK_ADS_AD_ACCOUNT_ID. Detalhes: ${result.error}`
            }
          />
        </Block>
      </Section>
    </>
  );
}
