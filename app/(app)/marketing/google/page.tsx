import { Megaphone, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { CampaignsTable } from "@/components/marketing/campaigns-table";
import { Badge } from "@/components/ui/badge";
import { listCampaigns } from "@/lib/integrations/google-ads/client";

export const metadata: Metadata = { title: "Google Ads · Marketing" };

/** Honest message per failure kind (OAuth ok, developer token, missing credential). */
function googleAdsEmptyMessage(error: string): string {
  if (
    error.includes("DEVELOPER_TOKEN_INVALID") ||
    error.includes("DEVELOPER_TOKEN_NOT_APPROVED")
  ) {
    return `OAuth conectado, mas o developer token é inválido ou não aprovado. Obtenha um token no API Center de uma conta de administrador (MCC) e atualize GOOGLE_ADS_DEVELOPER_TOKEN (runbook registrado com o administrador). Detalhes: ${error}`;
  }
  if (error.includes("é obrigatória nesta fase")) {
    return `Credenciais Google Ads ausentes. Configure GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_CUSTOMER_ID no .env e conecte via OAuth em Configurações. Detalhes: ${error}`;
  }
  return `Google Ads indisponível. Detalhes: ${error}`;
}

export default async function MarketingGooglePage() {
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
        eyebrow="Marketing › Google"
        title="Google Ads"
        description="Google Ads API (GAQL). Campanhas + métricas dos últimos 7 dias via Search/Shopping/Performance Max."
        meta={
          result.ok ? (
            <Badge variant="secondary" className="channel-google gap-1.5">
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
            emptyChannels={["Google Ads API"]}
            emptyMessage={
              result.ok
                ? "Nenhuma campanha retornada na janela de 7 dias."
                : googleAdsEmptyMessage(result.error)
            }
          />
        </Block>
      </Section>
    </>
  );
}
