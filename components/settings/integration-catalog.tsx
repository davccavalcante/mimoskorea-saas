import type { Icon } from "@phosphor-icons/react";
import {
  Megaphone,
  ShieldCheck,
  Sparkle,
  Stack,
  Storefront,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import {
  probeAmazon,
  probeGemini,
  probeGoogleAds,
  probeLinx,
  probeMercadoLivre,
  probeMetaAds,
  probeWooCommerce,
  probeXAds,
  probeXai,
} from "@/app/(app)/settings/integrations/actions";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { Block } from "@/components/layout/section";
import { ActionButton } from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withBasePath } from "@/lib/base-path";
import { readIntegrations } from "@/lib/state/cache";
import type { IntegrationsFile } from "@/lib/state/types";
import { cn } from "@/lib/utils";

/** Per-channel connection probes (only channels with locally testable credentials). */
function probeFor(
  integration: DerivedIntegration,
): { action: () => Promise<void>; successMessage: string } | null {
  if (integration.missingEnvs.length > 0) return null;
  if (integration.id === "wordpress") {
    return {
      action: probeWooCommerce,
      successMessage: "WooCommerce conectado. Status atualizado.",
    };
  }
  if (integration.id === "meta") {
    return {
      action: probeMetaAds,
      successMessage: "Meta Ads conectado. Status atualizado.",
    };
  }
  if (integration.id === "mercadolivre") {
    return {
      action: probeMercadoLivre,
      successMessage: "Mercado Livre conectado. Status atualizado.",
    };
  }
  if (integration.id === "linx") {
    return {
      action: probeLinx,
      successMessage: "Linx Microvix conectado. Status atualizado.",
    };
  }
  if (integration.id === "x-ads") {
    return {
      action: probeXAds,
      successMessage: "X Ads conectado. Status atualizado.",
    };
  }
  if (integration.id === "google-ads") {
    return {
      action: probeGoogleAds,
      successMessage: "Google Ads conectado. Status atualizado.",
    };
  }
  if (integration.id === "amazon") {
    return {
      action: probeAmazon,
      successMessage: "Amazon SP-API conectado. Status atualizado.",
    };
  }
  if (integration.id === "gemini") {
    return {
      action: probeGemini,
      successMessage: "Google Gemini respondeu. Motor HIM/NHE operante.",
    };
  }
  if (integration.id === "xai") {
    return {
      action: probeXai,
      successMessage: "xAI Grok respondeu. Failover operante.",
    };
  }
  return null;
}

type Category = "IA" | "Anúncios" | "Marketplaces" | "ERP";
type DerivedStatus = "connected" | "available" | "pending" | "error";

interface IntegrationDef {
  id: string;
  yamlKey: keyof IntegrationsFile | null;
  name: string;
  description: string;
  category: Category;
  envKeys: string[];
  manageHref?: string;
  /** OAuth route to start the connection (when supported). */
  connectHref?: string;
  /** POST endpoint that forgets persisted credentials (yaml sidecar). */
  disconnectHref?: string;
  docsHref?: string;
}

/**
 * The integrations catalog.
 *
 * Server Component: crosses env presence (server-side) with the status
 * persisted in `data/state/integrations.yaml` to derive `connected |
 * available | pending | error`. The envKeys here are the source of truth —
 * they must match `lib/env.ts` and the clients in `lib/integrations/*`.
 */
const integrations: IntegrationDef[] = [
  {
    id: "gemini",
    yamlKey: null,
    name: "Google Gemini (HIM/NHE)",
    description:
      "Motor orquestrador (HIM) e agente conversacional (NHE). Pool multi-chave via keymesh.",
    category: "IA",
    envKeys: ["GEMINI_API_KEY", "GEMINI_API_MODEL"],
    manageHref: "/analytics/nhe",
    docsHref: "https://ai.google.dev/gemini-api/docs",
  },
  {
    id: "xai",
    yamlKey: null,
    name: "xAI Grok",
    description:
      "Failover conversacional do NHE (cadeia modelchain Gemini → Grok).",
    category: "IA",
    envKeys: ["XAI_API_KEY", "XAI_API_MODEL"],
    manageHref: "/analytics/nhe",
    docsHref: "https://docs.x.ai",
  },
  {
    id: "meta",
    yamlKey: "meta",
    name: "Meta Ads",
    description: "Campanhas, criativos e métricas Facebook/Instagram.",
    category: "Anúncios",
    envKeys: [
      "META_APP_ID",
      "META_APP_SECRET",
      "META_CLIENT_TOKEN",
      "META_BUSINESS_ID",
      "META_AD_ACCOUNT_ID",
      "META_REDIRECT_URL",
    ],
    manageHref: "/marketing/meta",
    connectHref: "/api/integrations/meta/connect",
    disconnectHref: "/api/integrations/meta/disconnect",
    docsHref: "https://developers.facebook.com/docs/marketing-apis",
  },
  {
    id: "google-ads",
    yamlKey: "google_ads",
    name: "Google Ads",
    description: "Campanhas Search, Performance Max e Shopping.",
    category: "Anúncios",
    envKeys: [
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
      "GOOGLE_ADS_CUSTOMER_ID",
      "GOOGLE_ADS_DEVELOPER_TOKEN",
    ],
    manageHref: "/marketing/google",
    connectHref: "/api/integrations/google-ads/connect",
    disconnectHref: "/api/integrations/google-ads/disconnect",
    docsHref:
      "https://developers.google.com/google-ads/api/docs/oauth/cloud-project",
  },
  {
    id: "tiktok-ads",
    yamlKey: "tiktok_ads",
    name: "TikTok Ads",
    description: "Marketing API v1.3 para campanhas TikTok.",
    category: "Anúncios",
    envKeys: ["TIKTOK_APP_ID", "TIKTOK_APP_SECRET", "TIKTOK_ADS_AD_ACCOUNT_ID"],
    manageHref: "/marketing/tiktok",
    connectHref: "/api/integrations/tiktok-ads/connect",
    disconnectHref: "/api/integrations/tiktok-ads/disconnect",
    docsHref: "https://business-api.tiktok.com/portal/docs",
  },
  {
    id: "x-ads",
    yamlKey: "x_ads",
    name: "X Ads",
    description:
      "Promoções pagas na rede X (OAuth 1.0a). Configurar chaves manualmente em .env.",
    category: "Anúncios",
    envKeys: [
      "X_ADS_API_KEY",
      "X_ADS_API_SECRET",
      "X_ADS_ACCESS_TOKEN",
      "X_ADS_ACCESS_TOKEN_SECRET",
    ],
    manageHref: "/marketing/x",
    disconnectHref: "/api/integrations/x-ads/disconnect",
    docsHref: "https://developer.x.com/en/docs/twitter-ads-api",
  },
  {
    id: "wordpress",
    yamlKey: "woocommerce",
    name: "WooCommerce",
    description: "Loja própria em WordPress: pedidos e produtos.",
    category: "Marketplaces",
    envKeys: [
      "WOOCOMMERCE_API_URL",
      "WOOCOMMERCE_CONSUMER_KEY",
      "WOOCOMMERCE_CONSUMER_SECRET",
    ],
    manageHref: "/sales/wordpress",
    docsHref: "https://woocommerce.com/document/woocommerce-rest-api/",
  },
  {
    id: "amazon",
    yamlKey: "amazon",
    name: "Amazon SP-API",
    description: "Marketplace Amazon Brasil via Selling Partner API.",
    category: "Marketplaces",
    envKeys: [
      "AMAZON_SPAPI_CLIENT_ID",
      "AMAZON_SPAPI_CLIENT_SECRET",
      "AMAZON_SPAPI_REFRESH_TOKEN",
    ],
    manageHref: "/sales/amazon",
    connectHref: "/api/integrations/amazon-spapi/connect",
    disconnectHref: "/api/integrations/amazon-spapi/disconnect",
    docsHref: "https://developer-docs.amazon.com/sp-api/",
  },
  {
    id: "mercadolivre",
    yamlKey: "mercadolivre",
    name: "Mercado Livre",
    description: "API REST + OAuth refresh do Meli.",
    category: "Marketplaces",
    envKeys: [
      "MELI_CLIENT_ID",
      "MELI_CLIENT_SECRET",
      "MELI_USER_ID",
      "MELI_REFRESH_TOKEN",
    ],
    manageHref: "/sales/mercadolivre",
    docsHref: "https://developers.mercadolivre.com.br",
  },
  {
    id: "shopee",
    yamlKey: "shopee",
    name: "Shopee",
    description: "Open Platform v2 da Shopee Brasil.",
    category: "Marketplaces",
    envKeys: ["SHOPEE_PARTNER_ID", "SHOPEE_PARTNER_KEY", "SHOPEE_REGION"],
    manageHref: "/sales/shopee",
    connectHref: "/api/integrations/shopee/connect",
    disconnectHref: "/api/integrations/shopee/disconnect",
    docsHref: "https://open.shopee.com/developer-guide",
  },
  {
    id: "linx",
    yamlKey: "linx",
    name: "Linx Microvix",
    description: "ERP / PDV: fonte primária do catálogo.",
    category: "ERP",
    envKeys: [
      "LINX_CNPJ",
      "LINX_SAIDA_USER",
      "LINX_SAIDA_KEY",
      "LINX_B2C_KEY",
      "LINX_ENDPOINT",
    ],
    manageHref: "/logistics/linx",
    docsHref:
      "https://share.linx.com.br/display/SHOPLINXMICRPUB/WebService+B2C",
  },
];

const categories: { id: Category; label: string; icon: Icon }[] = [
  { id: "IA", label: "Inteligência Artificial", icon: Sparkle },
  { id: "Anúncios", label: "Tráfego pago", icon: Megaphone },
  { id: "Marketplaces", label: "Canais de venda", icon: Storefront },
  { id: "ERP", label: "ERP & catálogo", icon: Stack },
];

interface DerivedIntegration extends IntegrationDef {
  status: DerivedStatus;
  missingEnvs: string[];
  lastSyncedAt: string | null;
  lastError: string | null;
  rowCount: number | null;
}

function deriveStatus(
  def: IntegrationDef,
  yaml: IntegrationsFile | null,
): DerivedIntegration {
  const missingEnvs = def.envKeys.filter((k) => !process.env[k]);
  const persisted = def.yamlKey ? (yaml?.[def.yamlKey] ?? null) : null;
  let status: DerivedStatus = "pending";
  if (persisted?.status === "connected") status = "connected";
  else if (persisted?.status === "error") status = "error";
  else if (missingEnvs.length === 0) status = "available";
  return {
    ...def,
    status,
    missingEnvs,
    lastSyncedAt: persisted?.last_synced_at ?? null,
    lastError: persisted?.last_error ?? null,
    rowCount: persisted?.row_count ?? null,
  };
}

export async function IntegrationCatalog() {
  const yaml = await readIntegrations();
  const enriched = integrations.map((def) => deriveStatus(def, yaml));

  const connected = enriched.filter((i) => i.status === "connected").length;
  const errored = enriched.filter((i) => i.status === "error").length;
  const available = enriched.filter((i) => i.status === "available").length;
  const pending = enriched.filter((i) => i.status === "pending").length;

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Block>
          <KpiStat
            label="Conectados"
            valueText={`${connected} de ${enriched.length}`}
            caption="canais ativos"
            size="md"
          />
        </Block>
        <Block>
          <KpiStat
            label="Com erro"
            valueText={errored.toLocaleString("pt-BR")}
            caption={errored > 0 ? "pedem atenção" : "nenhum"}
            size="md"
          />
        </Block>
        <Block>
          <KpiStat
            label="Disponíveis"
            valueText={available.toLocaleString("pt-BR")}
            caption="envs prontos, testar/conectar"
            size="md"
          />
        </Block>
        <Block>
          <KpiStat
            label="Pendentes"
            valueText={pending.toLocaleString("pt-BR")}
            caption="faltam credenciais no .env"
            size="md"
          />
        </Block>
      </div>

      {categories.map((cat) => {
        const items = enriched.filter((i) => i.category === cat.id);
        if (items.length === 0) return null;
        const Icon = cat.icon;
        return (
          <section key={cat.id} className="flex flex-col gap-3">
            <header className="flex items-center gap-2">
              <Icon className="size-4 text-muted-foreground" aria-hidden />
              <h2 className="text-sm font-semibold tracking-tight">
                {cat.label}
              </h2>
            </header>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {items.map((integration) => (
                <IntegrationCard
                  key={integration.id}
                  integration={integration}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function IntegrationCard({ integration }: { integration: DerivedIntegration }) {
  const action = pickAction(integration);
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-semibold tracking-tight">
            {integration.name}
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {integration.description}
          </p>
        </div>
        <StatusBadge status={integration.status} />
      </header>

      <div className="flex flex-wrap gap-1">
        {integration.envKeys.map((key) => {
          const missing = integration.missingEnvs.includes(key);
          return (
            <code
              key={key}
              title={missing ? `${key} ausente em .env` : `${key} configurado`}
              className={cn(
                "rounded px-1.5 py-0.5 font-mono text-[10px]",
                missing
                  ? "bg-destructive/10 text-destructive"
                  : "bg-surface-muted text-muted-foreground",
              )}
            >
              {key}
            </code>
          );
        })}
      </div>

      {integration.lastSyncedAt ? (
        <p className="text-[10px] text-muted-foreground">
          Última sync:{" "}
          {new Date(integration.lastSyncedAt).toLocaleString("pt-BR")}
          {integration.rowCount !== null
            ? ` · ${integration.rowCount.toLocaleString("pt-BR")} registros`
            : ""}
        </p>
      ) : null}
      {integration.lastError ? (
        <p className="line-clamp-2 text-[10px] text-destructive">
          Último erro: {integration.lastError}
        </p>
      ) : null}

      <footer className="mt-auto flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          {action.href ? (
            <Button
              asChild
              size="sm"
              variant={
                integration.status === "connected" ? "outline" : "default"
              }
              className={cn(
                integration.status === "connected"
                  ? ""
                  : "bg-foreground text-background hover:bg-foreground/90",
              )}
            >
              {action.href.startsWith("/api/") ? (
                // OAuth connect is a Route Handler: a plain <a> avoids the
                // router prefetching the handler (which would mint a state
                // cookie in the background) and carries the explicit basePath.
                <a href={withBasePath(action.href)}>{action.label}</a>
              ) : (
                <Link href={action.href}>{action.label}</Link>
              )}
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled title={action.title}>
              {action.label}
            </Button>
          )}
          {probeFor(integration) ? (
            // The probe validates the connection live and persists the
            // honest status in integrations.yaml.
            <ActionButton
              action={probeFor(integration)!.action}
              size="sm"
              variant="outline"
              pendingLabel="Testando..."
              successMessage={probeFor(integration)!.successMessage}
            >
              Testar conexão
            </ActionButton>
          ) : null}
          {integration.status === "connected" && integration.disconnectHref ? (
            // Native form action resolved by the browser: explicit basePath.
            <form
              action={withBasePath(integration.disconnectHref)}
              method="post"
            >
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="border-destructive/40 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:ring-destructive/30"
              >
                Desconectar
              </Button>
            </form>
          ) : null}
        </div>
        {integration.docsHref ? (
          <a
            href={integration.docsHref}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            Documentação
          </a>
        ) : null}
      </footer>
    </article>
  );
}

function pickAction(i: DerivedIntegration): {
  label: string;
  href?: string;
  title?: string;
} {
  if (i.status === "connected" && i.manageHref)
    return { label: "Gerenciar", href: i.manageHref };
  if (i.status === "available" && i.connectHref)
    return { label: "Conectar", href: i.connectHref };
  if (i.status === "available" && i.manageHref)
    return { label: "Abrir", href: i.manageHref };
  if (i.status === "error" && i.manageHref)
    return { label: "Diagnosticar", href: i.manageHref };
  if (i.missingEnvs.length > 0) {
    return {
      label: "Configurar",
      title: `Adicione no .env: ${i.missingEnvs.join(", ")}`,
    };
  }
  return { label: "Indisponível", title: "Sem painel dedicado ainda." };
}

function StatusBadge({ status }: { status: DerivedStatus }) {
  if (status === "connected") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-success bg-success/15 text-foreground"
      >
        <ShieldCheck className="size-3" aria-hidden />
        Conectado
      </Badge>
    );
  }
  if (status === "error") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-destructive bg-destructive/10 text-destructive"
      >
        Erro
      </Badge>
    );
  }
  if (status === "available") {
    return (
      <Badge variant="outline" className="gap-1 text-foreground">
        Disponível
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground">
      Pendente
    </Badge>
  );
}
