import type { Icon } from "@phosphor-icons/react";
import {
  GearSix,
  Megaphone,
  ShoppingCart,
  Stack,
  Truck,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import { readIntegrations } from "@/lib/state/cache";
import type { IntegrationsFile } from "@/lib/state/types";
import { cn } from "@/lib/utils";

type ToolStatus = "connected" | "awaiting";

type Capability = {
  id: string;
  domain: string;
  icon: Icon;
  tools: { name: string; description: string }[];
  /** Data providers feeding this domain (UI label) */
  providers: string[];
  /**
   * Channels in `integrations.yaml` backing this domain. The status is
   * DERIVED from real state (constitution: no fake/hard-coded status): the
   * domain is `connected` if any listed channel is connected. Domains with
   * no external dependency (e.g. System) set `alwaysOn` instead.
   */
  channels: Array<keyof IntegrationsFile>;
  /** Always connected (does not depend on an external integration) */
  alwaysOn?: boolean;
};

const CAPABILITIES: Capability[] = [
  {
    id: "catalog",
    domain: "Catálogo",
    icon: Stack,
    providers: ["Linx", "WooCommerce"],
    channels: ["linx", "woocommerce"],
    tools: [
      {
        name: "catalog_summary",
        description: "Total de SKUs, ativos, divergências",
      },
      { name: "catalog_list_products", description: "Busca por nome ou SKU" },
    ],
  },
  {
    id: "sales",
    domain: "Vendas",
    icon: ShoppingCart,
    providers: ["WooCommerce", "Mercado Livre"],
    channels: ["woocommerce", "mercadolivre"],
    tools: [
      { name: "sales_summary", description: "Pedidos, GMV, ticket médio" },
      { name: "sales_pipeline", description: "Contagem por estágio" },
    ],
  },
  {
    id: "marketing",
    domain: "Marketing",
    icon: Megaphone,
    providers: ["Meta Ads", "Google Ads"],
    channels: ["meta", "google_ads"],
    tools: [
      {
        name: "marketing_campaign_performance",
        description: "Gasto, receita, ROAS por canal",
      },
    ],
  },
  {
    id: "finance",
    domain: "Financeiro",
    icon: Wallet,
    // finance_summary aggregates Woo + ML orders plus the manual entries
    // (physical stores, AP/AR) — these are the REAL sources feeding it.
    providers: ["WooCommerce", "Mercado Livre"],
    channels: ["woocommerce", "mercadolivre"],
    tools: [
      { name: "finance_summary", description: "A receber, a pagar, fluxo" },
    ],
  },
  {
    id: "logistics",
    domain: "Logística",
    icon: Truck,
    providers: ["Linx"],
    channels: ["linx"],
    tools: [
      {
        name: "logistics_shipments_status",
        description: "Postados, em trânsito, entregues",
      },
    ],
  },
  {
    id: "system",
    domain: "Sistema",
    icon: GearSix,
    providers: ["MKD Core"],
    channels: [],
    alwaysOn: true,
    tools: [
      {
        name: "system_integrations_status",
        description: "Estado das conexões",
      },
    ],
  },
];

/**
 * Derives a domain's status from the REAL integration state. Connected if
 * any of the domain's channels is `connected` in `integrations.yaml`, or if
 * the domain is `alwaysOn` (no external dependency).
 */
function deriveStatus(
  cap: Capability,
  integrations: IntegrationsFile | null,
): ToolStatus {
  if (cap.alwaysOn) return "connected";
  if (!integrations) return "awaiting";
  const connected = cap.channels.some(
    (ch) => integrations[ch]?.status === "connected",
  );
  return connected ? "connected" : "awaiting";
}

function StatusDot({ status }: { status: ToolStatus }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-1.5 rounded-full",
        status === "connected" ? "bg-live" : "bg-border",
      )}
    />
  );
}

function StatusLabel({ status }: { status: ToolStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider",
        status === "connected" ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <StatusDot status={status} />
      {status === "connected" ? "Conectado" : "Aguardando integração"}
    </span>
  );
}

export async function HimCapabilities() {
  const integrations = await readIntegrations();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {CAPABILITIES.map((cap, i) => {
        const Icon = cap.icon;
        const status = deriveStatus(cap, integrations);
        return (
          <article
            key={cap.id}
            className="mkd-enter group relative flex flex-col gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-foreground/30"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-md border border-border bg-surface-muted text-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <h3 className="text-sm font-semibold tracking-tight">
                  {cap.domain}
                </h3>
              </div>
              <StatusLabel status={status} />
            </header>

            <ul className="flex flex-col gap-1.5">
              {cap.tools.map((tool) => (
                <li
                  key={tool.name}
                  className="flex items-baseline gap-2 text-[13px] leading-snug"
                >
                  <code className="num-tabular shrink-0 rounded bg-surface-muted px-1.5 py-0.5 text-[11px] text-foreground">
                    {tool.name}
                  </code>
                  <span className="text-muted-foreground">
                    {tool.description}
                  </span>
                </li>
              ))}
            </ul>

            <footer className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                fontes
              </span>
              {cap.providers.map((p) => (
                <span
                  key={p}
                  className="rounded border border-border px-1.5 py-0.5 text-[11px] text-foreground"
                >
                  {p}
                </span>
              ))}
            </footer>
          </article>
        );
      })}
    </div>
  );
}
