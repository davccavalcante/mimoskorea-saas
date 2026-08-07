import {
  ArrowRight,
  DownloadSimple,
  Storefront,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { WeeklyOrdersChart } from "@/components/dashboard/weekly-orders-chart";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchOrders,
  fmtBrl,
  isCancelled,
  isPaid,
  weeklyBuckets,
} from "@/lib/dashboard/sector-data";
import { readIntegrations } from "@/lib/state/cache";
import type { IntegrationsFile } from "@/lib/state/types";

export const metadata: Metadata = { title: "Vendas" };

/** Sales channels: label, route and (optional) key in integrations.yaml. */
const CHANNELS: Array<{
  key: keyof IntegrationsFile;
  label: string;
  href: string;
  live: "woo" | "ml" | "status";
}> = [
  {
    key: "woocommerce",
    label: "WooCommerce",
    href: "/sales/wordpress",
    live: "woo",
  },
  {
    key: "mercadolivre",
    label: "Mercado Livre",
    href: "/sales/mercadolivre",
    live: "ml",
  },
  { key: "amazon", label: "Amazon", href: "/sales/amazon", live: "status" },
  { key: "shopee", label: "Shopee", href: "/sales/shopee", live: "status" },
];

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  connected: { label: "Conectado", cls: "bg-live" },
  error: { label: "Erro", cls: "bg-destructive" },
  pending: { label: "Pendente", cls: "bg-border" },
};

export default async function SalesPage() {
  await connection();
  const [orders, integrations] = await Promise.all([
    fetchOrders(30),
    readIntegrations(),
  ]);
  const active = orders.filter((o) => !isCancelled(o));
  const paid = active.filter(isPaid);
  const gmv = paid.reduce((s, o) => s + o.totalBrl, 0);
  const ticket = paid.length > 0 ? gmv / paid.length : 0;
  const weekly = weeklyBuckets(active);
  const hasSales = orders.length > 0;

  const woo = active.filter((o) => o.channel === "wordpress");
  const ml = active.filter((o) => o.channel === "mercadolivre");
  const recent = active.slice(0, 8);

  return (
    <>
      <PageHeader
        eyebrow="E-commerce omnichannel"
        title="Vendas"
        description="Pedidos consolidados de WooCommerce, Mercado Livre, Amazon e Shopee. Faturamento, ritmo e canais em tempo real."
        meta={
          <Badge variant="secondary" className="text-xs">
            {active.length} pedidos ativos (30d)
          </Badge>
        }
        actions={
          <Button asChild size="sm" variant="ghost">
            <Link href="/sales/orders" className="gap-1.5">
              Pedidos unificados
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        }
      />

      {/* KPIs */}
      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Pedidos (30d)"
              valueText={active.length.toLocaleString("pt-BR")}
              caption="Woo + ML, sem cancelados"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="GMV pago (30d)"
              valueText={fmtBrl(gmv)}
              caption={`${paid.length} pedidos pagos`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Ticket médio"
              valueText={fmtBrl(ticket)}
              caption="por pedido pago"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Pedidos hoje"
              valueText={(weekly[6]?.count ?? 0).toLocaleString("pt-BR")}
              caption="registrados hoje"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Ritmo da semana"
        description="Pedidos por dia nos últimos 7 dias."
      >
        <Block>
          {hasSales ? (
            <WeeklyOrdersChart data={weekly} />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Sem pedidos nos canais conectados.
            </p>
          )}
        </Block>
      </Section>

      {/* Canais de venda */}
      <Section
        title="Canais de venda"
        description="Status e contribuição por marketplace. Clique para o detalhe do canal."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {CHANNELS.map((c) => {
            const st = integrations?.[c.key]?.status;
            const chOrders = c.live === "woo" ? woo : c.live === "ml" ? ml : [];
            const chGmv = chOrders
              .filter(isPaid)
              .reduce((s, o) => s + o.totalBrl, 0);
            const badge = st ? STATUS_LABEL[st] : undefined;
            return (
              <Link
                key={c.key}
                href={c.href}
                className="block focus:outline-none"
              >
                <Block className="flex h-full flex-col gap-2 transition hover:border-foreground/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Storefront
                        className="size-4 text-muted-foreground"
                        aria-hidden
                      />
                      {c.label}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${badge?.cls ?? "bg-border/60"}`}
                      />
                      {badge?.label ?? "Não configurado"}
                    </span>
                  </div>
                  {c.live === "status" ? (
                    <p className="text-xs text-muted-foreground">
                      {st === "connected"
                        ? "Canal conectado."
                        : "Aguardando credencial/OAuth."}
                    </p>
                  ) : (
                    <>
                      <p className="num-tabular text-2xl font-semibold tracking-tight">
                        {fmtBrl(chGmv)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {chOrders.length} pedido(s) · 30d
                      </p>
                    </>
                  )}
                  <span className="mt-auto inline-flex items-center gap-1 pt-1 text-xs font-medium text-muted-foreground">
                    Detalhes
                    <ArrowRight className="size-3" aria-hidden />
                  </span>
                </Block>
              </Link>
            );
          })}
        </div>
      </Section>

      {/* Recent orders */}
      <Section title="Pedidos recentes" className="pt-2">
        <Block padded={false} className="overflow-hidden">
          {recent.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhum pedido recente.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Pedido</th>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 font-medium">Cliente</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 text-right font-medium">Total</th>
                    <th className="px-4 py-2 font-medium">Data</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((o) => (
                    <tr
                      key={`${o.channel}-${o.number}`}
                      className="border-b border-border/50"
                    >
                      <td className="px-4 py-2 font-mono text-xs">
                        #{o.number}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {o.channel === "wordpress"
                          ? "WooCommerce"
                          : "Mercado Livre"}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-2 text-xs">
                        {o.customer}
                      </td>
                      <td className="px-4 py-2">
                        <Badge
                          variant={isPaid(o) ? "secondary" : "outline"}
                          className="text-[10px]"
                        >
                          {o.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-right font-medium">
                        {fmtBrl(o.totalBrl)}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {o.date.toLocaleDateString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center gap-4 border-t border-border/50 p-3">
            <Link
              href="/sales/orders"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Todos os pedidos
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
            <Link
              href="/sales/reports"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              <DownloadSimple className="size-3.5" aria-hidden />
              Relatórios & export
            </Link>
          </div>
        </Block>
      </Section>
    </>
  );
}
