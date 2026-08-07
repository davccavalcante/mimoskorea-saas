import {
  ArrowRight,
  Download,
  type GearSix,
  Plug,
  Pulse,
  Robot,
  ShieldCheck,
  Sparkle,
  Users,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { getLlmHealth } from "@/lib/ai/llm/health";
import { SECTOR_LABELS } from "@/lib/auth/sectors";
import { getSession } from "@/lib/auth/server";
import { readUsers } from "@/lib/auth/users";
import { readIntegrations } from "@/lib/state/cache";
import {
  type ActivityEntry,
  activityFileSchema,
  automationsFileSchema,
  type IntegrationsFile,
} from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";

export const metadata: Metadata = { title: "Administração" };

/** Channels tracked in `integrations.yaml` (UI label + key). */
const CHANNELS: Array<{ key: keyof IntegrationsFile; label: string }> = [
  { key: "linx", label: "Linx" },
  { key: "woocommerce", label: "WooCommerce" },
  { key: "mercadolivre", label: "Mercado Livre" },
  { key: "meta", label: "Meta Ads" },
  { key: "google_ads", label: "Google Ads" },
  { key: "amazon", label: "Amazon" },
  { key: "shopee", label: "Shopee" },
  { key: "tiktok_ads", label: "TikTok Ads" },
  { key: "x_ads", label: "X Ads" },
];

const ACTIVITY_LABEL: Record<ActivityEntry["kind"], string> = {
  "integration.refresh": "Integração sincronizada",
  "integration.error": "Erro de integração",
  "state.write": "Escrita de estado",
  "auth.login": "Login",
  "auth.logout": "Logout",
  "task.create": "Tarefa criada",
  "task.update": "Tarefa atualizada",
  "finance.entry": "Lançamento financeiro",
  "system.note": "Nota do sistema",
};

/** pt-BR role labels (the UI never shows the raw identifier). */
const ROLE_LABEL: Record<string, string> = {
  owner: "Admin global",
  admin: "Administrador",
  manager: "Gerente",
  viewer: "Visualizador",
};

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.round(diffMs / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return `há ${d} d`;
}

export default async function SettingsPage() {
  await connection();
  const [session, integrations, users, health, automations, activity] =
    await Promise.all([
      getSession(),
      readIntegrations(),
      readUsers(),
      getLlmHealth(),
      readYamlSafe("automations.yaml", automationsFileSchema),
      readYamlSafe("activity.yaml", activityFileSchema),
    ]);

  const isOwner = session?.role === "owner";
  const connected = CHANNELS.filter(
    (c) => integrations?.[c.key]?.status === "connected",
  );
  const withError = CHANNELS.filter(
    (c) => integrations?.[c.key]?.status === "error",
  );
  const pending = users.filter((u) => u.status === "pending");
  const approved = users.filter((u) => u.status === "approved");
  const rules = automations?.rules ?? [];
  const enabledRules = rules.filter((r) => r.enabled).length;
  const recent = (activity?.entries ?? []).slice(0, 8);
  const cost =
    health.usage.costUsd > 0
      ? `US$ ${health.usage.costUsd.toFixed(4)}`
      : "US$ 0,00";
  const nf = new Intl.NumberFormat("pt-BR");
  const currentUser = users.find(
    (u) => u.email.toLowerCase() === (session?.email ?? "").toLowerCase(),
  );
  const lastAccess = currentUser?.last_login_at
    ? relativeTime(currentUser.last_login_at)
    : "—";
  const roleLabel = session?.role
    ? (ROLE_LABEL[session.role] ?? session.role)
    : "—";

  return (
    <>
      <PageHeader
        eyebrow="Conta & sistema"
        title="Administração"
        description={`Painel do administrador global. Logado como ${session?.email ?? "—"}${
          session?.sector ? ` · setor ${SECTOR_LABELS[session.sector]}` : ""
        }.`}
        meta={
          <Badge
            variant={isOwner ? "default" : "secondary"}
            className="text-xs"
          >
            {isOwner ? "Admin global" : "Administração"}
          </Badge>
        }
      />

      {/* KPIs vivos */}
      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Canais conectados"
              valueText={`${connected.length}/${CHANNELS.length}`}
              caption={
                withError.length > 0
                  ? `${withError.length} com erro`
                  : "integrações vivas"
              }
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Usuários"
              valueText={nf.format(approved.length)}
              caption={
                pending.length > 0
                  ? `${pending.length} aguardando aprovação`
                  : "todos aprovados"
              }
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="IA hoje"
              valueText={`${nf.format(health.usage.turns)} turnos`}
              caption={`${cost} · ${nf.format(health.usage.tokensIn + health.usage.tokensOut)} tokens`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Automações"
              valueText={`${enabledRules}/${rules.length}`}
              caption="regras ativas"
              size="md"
            />
          </Block>
        </div>
      </Section>

      {/* Administration cards */}
      <Section title="Áreas de administração" className="pt-2">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {/* USERS & SECTORS */}
          <AdminCard
            icon={Users}
            title="Usuários & setores"
            desc="Aprovar cadastros, atribuir e trocar setor."
            href="/settings/users"
            cta="Gerenciar usuários"
            highlight={
              pending.length > 0 ? `${pending.length} pendente(s)` : undefined
            }
          >
            {pending.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {pending.slice(0, 3).map((u) => (
                  <li
                    key={u.email}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate font-mono">{u.email}</span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      pediu{" "}
                      {u.requested_sector
                        ? SECTOR_LABELS[u.requested_sector]
                        : "—"}
                    </Badge>
                  </li>
                ))}
                {pending.length > 3 ? (
                  <li className="text-[11px] text-muted-foreground">
                    +{pending.length - 3} outros
                  </li>
                ) : null}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                {approved.length} usuário(s) aprovado(s). Nenhum pendente.
              </p>
            )}
          </AdminCard>

          {/* INTEGRATIONS */}
          <AdminCard
            icon={Plug}
            title="Integrações"
            desc="Status real por canal + testar conexão."
            href="/settings/integrations"
            cta="Gerenciar integrações"
          >
            <div className="grid grid-cols-1 gap-1">
              {CHANNELS.map((c) => {
                const st = integrations?.[c.key]?.status;
                return (
                  <div
                    key={c.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-muted-foreground">{c.label}</span>
                    <StatusDot status={st} />
                  </div>
                );
              })}
            </div>
          </AdminCard>

          {/* INTELLIGENCE (AI) */}
          <AdminCard
            icon={Sparkle}
            title="Inteligência (NHE/HIM)"
            desc="Modelo, chaves, custo e observabilidade."
            href="/analytics/nhe"
            cta="Observabilidade da IA"
          >
            <dl className="flex flex-col gap-1.5 text-xs">
              <Row k="Modelo" v={health.gemini.model} mono />
              <Row
                k="Chaves Gemini"
                v={`${health.gemini.keyCount} (keymesh)`}
              />
              <Row
                k="Failover xAI"
                v={
                  health.xai.enabled
                    ? `${health.xai.keyCount} chave(s)`
                    : "sem créditos"
                }
              />
              <Row k="Custo hoje" v={cost} />
              <Row k="Conversas" v={nf.format(health.conversations)} />
            </dl>
          </AdminCard>

          {/* AUTOMATIONS */}
          <AdminCard
            icon={Robot}
            title="Automações IA"
            desc="Regras gatilho -> ação (NHE/webhook)."
            href="/settings/automations"
            cta="Gerenciar automações"
          >
            <p className="text-xs text-muted-foreground">
              {rules.length === 0
                ? "Nenhuma regra cadastrada."
                : `${enabledRules} de ${rules.length} regra(s) ativa(s).`}
            </p>
          </AdminCard>

          {/* DATA & EXPORT */}
          <AdminCard
            icon={Download}
            title="Dados & exportação"
            desc="Downloads JSON/NDJSON dos snapshots e state."
            href="/settings/export"
            cta="Exportar dados"
          >
            <p className="text-xs text-muted-foreground">
              Estado persistido em <span className="font-mono">data/state</span>{" "}
              (YAML, sem banco).
            </p>
          </AdminCard>

          {/* SYSTEM & SECURITY */}
          <AdminCard
            icon={ShieldCheck}
            title="Sistema & segurança"
            desc="Identidade, sessão e saúde do sistema."
            href="/ops/notifications"
            cta="Central de notificações"
          >
            <dl className="flex flex-col gap-1.5 text-xs">
              <Row k="Admin" v={session?.email ?? "—"} mono />
              <Row k="Papel" v={roleLabel} />
              <Row k="Último acesso" v={lastAccess} />
              <Row k="Persistência" v="YAML (single-tenant)" />
              <Row
                k="Canais com erro"
                v={
                  withError.length > 0
                    ? withError.map((c) => c.label).join(", ")
                    : "nenhum"
                }
              />
            </dl>
          </AdminCard>
        </div>
      </Section>

      {/* ATIVIDADE RECENTE */}
      <Section
        title="Atividade recente"
        description="Últimos eventos do sistema (integrações, estado, auth, tarefas)."
        className="pt-2"
      >
        <Block padded={false} className="overflow-hidden">
          {recent.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Sem atividade registrada ainda.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {recent.map((e) => (
                <li
                  key={e.id}
                  className="flex items-start gap-3 px-4 py-2.5 text-sm"
                >
                  <Pulse
                    className={`mt-0.5 size-3.5 shrink-0 ${
                      e.kind === "integration.error"
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }`}
                    aria-hidden
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium">
                        {ACTIVITY_LABEL[e.kind]}
                      </span>
                      {e.target ? (
                        <span className="font-mono text-xs text-muted-foreground">
                          {e.target}
                        </span>
                      ) : null}
                    </span>
                    {e.detail ? (
                      <span className="truncate text-xs text-muted-foreground">
                        {e.detail}
                      </span>
                    ) : null}
                  </div>
                  <span className="num-tabular shrink-0 text-[11px] text-muted-foreground">
                    {relativeTime(e.ts)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-border/50 p-3">
            <Link
              href="/ops/activity"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Ver toda a atividade
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </Block>
      </Section>
    </>
  );
}

function AdminCard({
  icon: Icon,
  title,
  desc,
  href,
  cta,
  highlight,
  children,
}: {
  icon: typeof GearSix;
  title: string;
  desc: string;
  href: string;
  cta: string;
  highlight?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <Block className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-md border border-border bg-surface-muted text-foreground">
            <Icon className="size-4" aria-hidden />
          </span>
          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        </div>
        {highlight ? (
          <Badge variant="default" className="text-[10px]">
            {highlight}
          </Badge>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{desc}</p>
      <div className="flex-1">{children}</div>
      <Link
        href={href}
        className="inline-flex items-center gap-1.5 border-t border-border/50 pt-3 text-xs font-medium transition hover:text-foreground"
      >
        {cta}
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </Block>
  );
}

function StatusDot({ status }: { status: string | undefined }) {
  const map: Record<string, { label: string; cls: string }> = {
    connected: { label: "Conectado", cls: "bg-live" },
    error: { label: "Erro", cls: "bg-destructive" },
    pending: { label: "Pendente", cls: "bg-border" },
    disconnected: { label: "Desconectado", cls: "bg-border" },
  };
  const s = status ? map[status] : undefined;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${s?.cls ?? "bg-border/60"}`}
      />
      {s?.label ?? "Não configurado"}
    </span>
  );
}

function Row({ k, v, mono = false }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd
        className={`truncate text-right ${mono ? "font-mono text-[11px]" : ""}`}
      >
        {v}
      </dd>
    </div>
  );
}
