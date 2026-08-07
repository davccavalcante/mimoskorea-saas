import { Megaphone, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { CampaignsTable } from "@/components/marketing/campaigns-table";
import { Badge } from "@/components/ui/badge";
import { listCampaigns } from "@/lib/integrations/x-ads/client";

export const metadata: Metadata = { title: "X Ads · Marketing" };

/** Honest message per failure kind (missing credential vs. app without Ads API access). */
function xAdsEmptyMessage(error: string): string {
  if (error.includes("UNAUTHORIZED_CLIENT_APPLICATION")) {
    return `App X autenticado, mas SEM acesso à Ads API (aprovação pendente da X; runbook registrado com o administrador). Detalhes: ${error}`;
  }
  if (error.includes("é obrigatória nesta fase")) {
    return `Credenciais X ausentes. Configure X_ADS_API_KEY, X_ADS_API_SECRET, X_ADS_ACCESS_TOKEN, X_ADS_ACCESS_TOKEN_SECRET no .env. Detalhes: ${error}`;
  }
  return `X Ads indisponível. Detalhes: ${error}`;
}

export default async function MarketingXPage() {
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
        eyebrow="Marketing › X"
        title="X Ads (Twitter)"
        description="X Ads API v12 (OAuth 1.0a). Skeleton: métricas detalhadas serão habilitadas quando envs validarem."
        meta={
          result.ok ? (
            <Badge variant="secondary" className="gap-1.5">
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
            emptyChannels={["X Ads API"]}
            emptyMessage={
              result.ok
                ? "Nenhuma campanha encontrada na conta de anúncios."
                : xAdsEmptyMessage(result.error)
            }
          />
        </Block>
      </Section>
    </>
  );
}
