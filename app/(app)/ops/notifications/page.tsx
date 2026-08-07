import {
  Bell,
  BellRinging,
  CheckCircle,
  UserPlus,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { SECTOR_LABELS } from "@/lib/auth/sectors";
import { readUsers } from "@/lib/auth/users";
import { readIntegrations } from "@/lib/state/cache";
import {
  activityFileSchema,
  alertsFileSchema,
  type IntegrationsFile,
} from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";

export const metadata: Metadata = { title: "Notificações" };

const CHANNEL_LABEL: Record<string, string> = {
  linx: "Linx (ERP)",
  woocommerce: "WooCommerce",
  mercadolivre: "Mercado Livre",
  meta: "Meta Ads",
  google_ads: "Google Ads",
  x_ads: "X Ads",
  amazon: "Amazon",
  shopee: "Shopee",
  tiktok_ads: "TikTok Ads",
};

const ALERT_KIND_LABEL: Record<string, string> = {
  stock_low: "Estoque baixo",
  sku_divergence: "SKU fora do Linx",
  sales_drop: "Queda de vendas",
  roas_drop: "Queda de ROAS",
};

export default async function NotificationsPage() {
  await connection();
  const [integrations, alerts, activity, users] = await Promise.all([
    readIntegrations(),
    readYamlSafe("alerts.yaml", alertsFileSchema),
    readYamlSafe("activity.yaml", activityFileSchema),
    readUsers().catch(() => []),
  ]);

  // Integration errors (status === 'error').
  const errors = Object.entries((integrations ?? {}) as IntegrationsFile)
    .filter(([, v]) => v?.status === "error")
    .map(([channel, v]) => ({
      channel,
      error: v?.last_error ?? "falha na última sincronização",
    }));

  // Alerts monitoring (active rules).
  const activeRules = (alerts?.rules ?? []).filter((r) => r.enabled);

  // Recent failures on the activity feed.
  const recentErrors = (activity?.entries ?? [])
    .filter((e) => e.kind === "integration.error")
    .slice()
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, 10);

  // Signups awaiting global admin approval (only the owner/administracao
  // sees /ops). Actionable signal in Settings > Users.
  const pendingUsers = users.filter((u) => u.status === "pending");

  const totalCritical = errors.length;

  return (
    <>
      <PageHeader
        eyebrow="Operações › Notificações"
        title="Central de notificações"
        description="Sinais operacionais que pedem atenção: canais com erro, regras de alerta ativas e falhas recentes. Agregado das fontes reais (integrations.yaml, alerts.yaml, activity.yaml)."
        meta={
          totalCritical > 0 ? (
            <Badge variant="destructive" className="gap-1.5">
              <WarningCircle className="size-3.5" aria-hidden /> {totalCritical}{" "}
              crítico(s)
            </Badge>
          ) : pendingUsers.length > 0 ? (
            <Badge variant="outline" className="gap-1.5">
              <UserPlus className="size-3.5" aria-hidden />{" "}
              {pendingUsers.length} aprovação(ões) pendente(s)
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1.5">
              <CheckCircle className="size-3.5" aria-hidden /> Sem pendências
            </Badge>
          )
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Integrações com erro"
              valueText={errors.length.toLocaleString("pt-BR")}
              caption="status = error"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Cadastros pendentes"
              valueText={pendingUsers.length.toLocaleString("pt-BR")}
              caption="aguardando aprovação"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Regras de alerta ativas"
              valueText={activeRules.length.toLocaleString("pt-BR")}
              caption="monitorando"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Falhas recentes"
              valueText={recentErrors.length.toLocaleString("pt-BR")}
              caption="no feed de atividade"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Erros de integração"
        description="Canais que falharam na última verificação."
      >
        <Block padded={false} className="overflow-hidden">
          {errors.length === 0 ? (
            <p className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
              <CheckCircle className="size-4 text-success" aria-hidden /> Todos
              os canais conectados sem erro.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {errors.map((e) => (
                <li
                  key={e.channel}
                  className="flex items-start gap-3 px-4 py-3"
                >
                  <WarningCircle
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {CHANNEL_LABEL[e.channel] ?? e.channel}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {e.error}
                    </p>
                  </div>
                  <Link
                    href="/settings/integrations"
                    className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Resolver
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </Section>

      {pendingUsers.length > 0 ? (
        <Section
          title="Cadastros aguardando aprovação"
          description="Novos usuários pediram acesso. Aprove ou recuse em Configurações › Usuários."
          className="pt-2"
        >
          <Block padded={false} className="overflow-hidden">
            <ul className="divide-y divide-border/50">
              {pendingUsers.map((u) => (
                <li key={u.email} className="flex items-start gap-3 px-4 py-3">
                  <UserPlus
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{u.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Setor pedido:{" "}
                      {u.requested_sector
                        ? SECTOR_LABELS[u.requested_sector]
                        : "—"}
                      {u.verification_code
                        ? ` · código ${u.verification_code}`
                        : ""}
                      {u.requested_at
                        ? ` · ${new Date(u.requested_at).toLocaleDateString("pt-BR")}`
                        : ""}
                    </p>
                  </div>
                  <Link
                    href="/settings/users"
                    className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Aprovar
                  </Link>
                </li>
              ))}
            </ul>
          </Block>
        </Section>
      ) : null}

      <Section
        title="Alertas monitorando"
        description="Regras ativas que disparam quando o limiar é cruzado."
        className="pt-2"
      >
        <Block padded={false} className="overflow-hidden">
          {activeRules.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhuma regra ativa. Configure em{" "}
              <Link href="/logistics/alerts" className="underline">
                Logística › Alertas
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {activeRules.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <BellRinging
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {ALERT_KIND_LABEL[r.kind] ?? r.kind} · limiar{" "}
                      {r.threshold}
                      {r.last_triggered_at
                        ? ` · último disparo ${new Date(r.last_triggered_at).toLocaleDateString("pt-BR")}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    ativa
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </Section>

      {recentErrors.length > 0 ? (
        <Section
          title="Falhas recentes"
          description="Últimos eventos de erro no feed de atividade."
          className="pt-2"
        >
          <Block padded={false} className="overflow-hidden">
            <ul className="divide-y divide-border/50">
              {recentErrors.map((e, i) => (
                <li
                  key={`${e.ts}-${i}`}
                  className="flex items-start gap-3 px-4 py-3"
                >
                  <Bell
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{e.detail ?? e.kind}</p>
                    {e.target ? (
                      <p className="text-xs text-muted-foreground">
                        {e.target}
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(e.ts).toLocaleString("pt-BR")}
                  </span>
                </li>
              ))}
            </ul>
          </Block>
        </Section>
      ) : null}
    </>
  );
}
