import type { Metadata } from "next";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { LivePulse } from "@/components/dashboard/live-pulse";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { activityFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";
import { ActivityFeed } from "./activity-feed";

export const metadata: Metadata = { title: "Atividade do sistema" };

export default async function OpsActivityPage() {
  await connection();
  const file = await readYamlSafe("activity.yaml", activityFileSchema);
  const entries = (file?.entries ?? [])
    .slice()
    .sort((a, b) => b.ts.localeCompare(a.ts));

  // KPIs derived from the real feed (nothing hard-coded).
  const total = entries.length;
  const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
  const last24h = entries.filter(
    (e) => new Date(e.ts).getTime() >= cutoff24h,
  ).length;
  const distinctKinds = new Set(entries.map((e) => e.kind)).size;
  const errorCount = entries.filter(
    (e) => e.kind === "integration.error",
  ).length;
  const mostRecent = entries[0]?.ts;

  return (
    <>
      <PageHeader
        eyebrow="Operações › Atividade"
        title="Feed do sistema"
        description="Cada write em data/state/* + sync de integrações + login/logout aparece aqui. Últimos 1000 eventos (FIFO), com busca e filtro por tipo."
        meta={
          <LivePulse
            active
            lastUpdated={
              mostRecent
                ? new Date(mostRecent).toLocaleString("pt-BR")
                : `${total} eventos`
            }
          />
        }
      />

      {total === 0 ? (
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["data/state/activity.yaml"]}
              message="Nenhum evento registrado ainda. Os eventos são gravados por refresh de integrações, Server Actions e crons via recordActivity."
              className="border-0 py-16"
            />
          </Block>
        </Section>
      ) : (
        <>
          <Section className="pt-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Block>
                <KpiStat
                  label="Eventos no feed"
                  valueText={total.toLocaleString("pt-BR")}
                  caption="máx. 1000 (FIFO)"
                  size="md"
                />
              </Block>
              <Block>
                <KpiStat
                  label="Últimas 24h"
                  valueText={last24h.toLocaleString("pt-BR")}
                  caption="eventos recentes"
                  size="md"
                />
              </Block>
              <Block>
                <KpiStat
                  label="Tipos distintos"
                  valueText={distinctKinds.toLocaleString("pt-BR")}
                  caption="categorias no feed"
                  size="md"
                />
              </Block>
              <Block>
                <KpiStat
                  label="Erros de integração"
                  valueText={errorCount.toLocaleString("pt-BR")}
                  caption={
                    errorCount > 0 ? "pedem atenção" : "nenhum registrado"
                  }
                  size="md"
                />
              </Block>
            </div>
          </Section>

          <Section className="pt-2">
            <Block padded={false} className="overflow-hidden">
              <ActivityFeed rows={entries} />
            </Block>
          </Section>
        </>
      )}
    </>
  );
}
