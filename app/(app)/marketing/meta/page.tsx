import { Megaphone, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { CampaignsTable } from "@/components/marketing/campaigns-table";
import { Badge } from "@/components/ui/badge";
import { listCampaigns } from "@/lib/integrations/meta/client";

export const metadata: Metadata = { title: "Meta Ads · Marketing" };

export default async function MarketingMetaPage() {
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
        eyebrow="Marketing › Meta"
        title="Meta Ads (Facebook + Instagram)"
        description="Marketing API v21. Campanhas, gastos, alcance e ROAS dos últimos 7 dias."
        meta={
          result.ok ? (
            <Badge variant="secondary" className="channel-meta gap-1.5">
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
            emptyChannels={["Meta Marketing API"]}
            emptyMessage={
              result.ok
                ? "Nenhuma campanha retornada na janela de 7 dias."
                : `Credenciais Meta ausentes ou inválidas. Conecte via /settings/integrations (botão "Conectar"), OU defina META_ACCESS_TOKEN + (META_AD_ACCOUNT_ID OU META_BUSINESS_ID) em .env. Detalhes: ${result.error}`
            }
          />
        </Block>
      </Section>
    </>
  );
}
