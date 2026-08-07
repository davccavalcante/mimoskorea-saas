import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withBasePath } from "@/lib/base-path";
import {
  fetchOrders,
  fmtBrl,
  isCancelled,
  isPaid,
} from "@/lib/dashboard/sector-data";

export const metadata: Metadata = { title: "Relatórios de vendas" };

const REPORTS = [
  {
    label: "Pedidos unificados (CSV)",
    href: "/api/sales/report?format=csv",
    note: "Woo + ML últimos 30 dias",
  },
  {
    label: "Pedidos unificados (JSON)",
    href: "/api/sales/report?format=json",
    note: "mesmo conjunto, formato JSON",
  },
];

export default async function SalesReportsPage() {
  await connection();
  const orders = await fetchOrders(30);
  const active = orders.filter((o) => !isCancelled(o));
  const cancelled = orders.filter(isCancelled);
  const paid = active.filter(isPaid);
  const gmv = paid.reduce((s, o) => s + o.totalBrl, 0);
  const ticket = paid.length > 0 ? gmv / paid.length : 0;
  const cancelRate =
    orders.length > 0 ? (cancelled.length / orders.length) * 100 : 0;

  // GMV per channel.
  const channels = [
    {
      label: "WooCommerce",
      list: active.filter((o) => o.channel === "wordpress"),
    },
    {
      label: "Mercado Livre",
      list: active.filter((o) => o.channel === "mercadolivre"),
    },
  ].map((c) => ({
    label: c.label,
    count: c.list.length,
    gmv: c.list.filter(isPaid).reduce((s, o) => s + o.totalBrl, 0),
  }));

  // Distribution by status (all orders, incl. cancelled).
  const statusCount = new Map<string, number>();
  for (const o of orders)
    statusCount.set(o.status, (statusCount.get(o.status) ?? 0) + 1);
  const statuses = [...statusCount.entries()].sort((a, b) => b[1] - a[1]);

  // Top orders by value.
  const topOrders = [...active]
    .sort((a, b) => b.totalBrl - a.totalBrl)
    .slice(0, 8);

  return (
    <>
      <PageHeader
        eyebrow="Vendas › Relatórios"
        title="Relatórios de vendas"
        description="Análise dos pedidos dos últimos 30 dias (WooCommerce + Mercado Livre) com exportação em CSV e JSON."
      />

      {/* KPIs */}
      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Pedidos (30d)"
              valueText={orders.length.toLocaleString("pt-BR")}
              caption={`${active.length} ativos`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="GMV pago"
              valueText={fmtBrl(gmv)}
              caption={`${paid.length} pagos`}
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
              label="Taxa de cancelamento"
              valueText={`${cancelRate.toFixed(1)}%`}
              caption={`${cancelled.length} cancelado(s)`}
              size="md"
            />
          </Block>
        </div>
      </Section>

      {/* GMV per channel + status side by side */}
      <Section title="Faturamento por canal" className="pt-2">
        <div className="grid gap-3 lg:grid-cols-2">
          <Block padded={false} className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Canal</th>
                  <th className="px-4 py-2 text-right font-medium">Pedidos</th>
                  <th className="px-4 py-2 text-right font-medium">GMV pago</th>
                </tr>
              </thead>
              <tbody>
                {channels.map((c) => (
                  <tr key={c.label} className="border-b border-border/50">
                    <td className="px-4 py-2 font-medium">{c.label}</td>
                    <td className="px-4 py-2 text-right num-tabular">
                      {c.count.toLocaleString("pt-BR")}
                    </td>
                    <td className="px-4 py-2 text-right num-tabular">
                      {fmtBrl(c.gmv)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/20 font-medium">
                  <td className="px-4 py-2">Total</td>
                  <td className="px-4 py-2 text-right num-tabular">
                    {active.length.toLocaleString("pt-BR")}
                  </td>
                  <td className="px-4 py-2 text-right num-tabular">
                    {fmtBrl(gmv)}
                  </td>
                </tr>
              </tbody>
            </table>
          </Block>

          <Block>
            <h3 className="mb-2 text-sm font-semibold tracking-tight">
              Distribuição por status
            </h3>
            {statuses.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Sem pedidos no período.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {statuses.map(([status, count]) => {
                  const pct =
                    orders.length > 0 ? (count / orders.length) * 100 : 0;
                  return (
                    <li
                      key={status}
                      className="flex items-center gap-2 text-xs"
                    >
                      <span className="w-28 shrink-0 truncate font-mono text-muted-foreground">
                        {status}
                      </span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full rounded-full bg-foreground/70"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <span className="num-tabular w-16 shrink-0 text-right">
                        {count} · {pct.toFixed(0)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Block>
        </div>
      </Section>

      {/* Top orders */}
      <Section title="Maiores pedidos (30d)" className="pt-2">
        <Block padded={false} className="overflow-hidden">
          {topOrders.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhum pedido no período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Pedido</th>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 font-medium">Cliente</th>
                    <th className="px-4 py-2 text-right font-medium">Total</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {topOrders.map((o) => (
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
                      <td className="px-4 py-2 text-right font-medium">
                        {fmtBrl(o.totalBrl)}
                      </td>
                      <td className="px-4 py-2">
                        <Badge
                          variant={isPaid(o) ? "secondary" : "outline"}
                          className="text-[10px]"
                        >
                          {o.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>

      {/* Exports */}
      <Section
        title="Exportar"
        description="Baixe o conjunto de pedidos unificados (últimos 30 dias)."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {REPORTS.map((r) => (
            <Block key={r.href}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{r.label}</p>
                  <p className="text-xs text-muted-foreground">{r.note}</p>
                </div>
                <Button asChild size="sm" variant="ghost">
                  {/* Raw <a> resolved by the browser: needs the explicit basePath. */}
                  <a href={withBasePath(r.href)} download className="gap-1.5">
                    <DownloadSimple className="size-4" aria-hidden /> Baixar
                  </a>
                </Button>
              </div>
            </Block>
          ))}
        </div>
      </Section>
    </>
  );
}
