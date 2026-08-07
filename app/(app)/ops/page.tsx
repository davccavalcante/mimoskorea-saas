import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { readUsers } from "@/lib/auth/users";
import { readIntegrations } from "@/lib/state/cache";
import {
  activityFileSchema,
  alertsFileSchema,
  type IntegrationsFile,
  tasksFileSchema,
} from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";

export const metadata: Metadata = { title: "Operações" };

const links = [
  {
    href: "/ops/tasks",
    title: "Tarefas",
    desc: "Lista + criação com responsável e prazo (data/state/tasks.yaml).",
  },
  {
    href: "/ops/kanban",
    title: "Kanban",
    desc: "Quadro 4 colunas (a fazer/andamento/bloqueada/concluída).",
  },
  {
    href: "/ops/activity",
    title: "Atividade",
    desc: "Feed ao vivo dos writes de estado, syncs e login; busca e filtro por tipo.",
  },
  {
    href: "/ops/notifications",
    title: "Notificações",
    desc: "Erros de integração, alertas ativos e falhas recentes.",
  },
  {
    href: "/ops/teams",
    title: "Equipe",
    desc: "Membros, papel e setor; gestão em Configurações › Usuários.",
  },
];

export default async function OpsPage() {
  await connection();
  const [tasks, alerts, activity, integrations, users] = await Promise.all([
    readYamlSafe("tasks.yaml", tasksFileSchema),
    readYamlSafe("alerts.yaml", alertsFileSchema),
    readYamlSafe("activity.yaml", activityFileSchema),
    readIntegrations(),
    readUsers(),
  ]);
  const openTasks = (tasks?.tasks ?? []).filter(
    (t) => t.status !== "done",
  ).length;
  const activeAlerts = (alerts?.rules ?? []).filter((r) => r.enabled).length;
  const errorChannels = Object.values(
    (integrations ?? {}) as IntegrationsFile,
  ).filter((v) => v?.status === "error").length;
  const events = (activity?.entries ?? []).length;

  return (
    <>
      <PageHeader
        eyebrow="Equipe & tarefas"
        title="Operações"
        description="Tarefas, kanban, feed de atividade, notificações e equipe da operação interna."
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Tarefas abertas"
              valueText={openTasks.toLocaleString("pt-BR")}
              caption="não concluídas"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Alertas ativos"
              valueText={activeAlerts.toLocaleString("pt-BR")}
              caption="regras habilitadas"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Integrações com erro"
              valueText={errorChannels.toLocaleString("pt-BR")}
              caption="pedem atenção"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Membros"
              valueText={users.length.toLocaleString("pt-BR")}
              caption={`${events} eventos no feed`}
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Áreas"
        description="Módulos de operação interna."
        className="pt-2"
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="block focus:outline-none"
            >
              <Block className="h-full transition hover:border-foreground/40">
                <h3 className="text-sm font-semibold tracking-tight">
                  {l.title}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{l.desc}</p>
              </Block>
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
