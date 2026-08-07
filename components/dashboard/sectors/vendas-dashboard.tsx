import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { WeeklyOrdersChart } from "@/components/dashboard/weekly-orders-chart";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import {
  fetchOrders,
  fmtBrl,
  isCancelled,
  isPaid,
  weeklyBuckets,
} from "@/lib/dashboard/sector-data";

/**
 * The Sales sector panel: orders, GMV, average ticket, weekly pace,
 * per-channel breakdown, and recent orders. Every number comes from real Woo + ML.
 */
export async function VendasDashboard() {
  const orders = await fetchOrders(30);
  const active = orders.filter((o) => !isCancelled(o));
  const paid = active.filter(isPaid);
  const gmv = paid.reduce((s, o) => s + o.totalBrl, 0);
  const ticket = paid.length > 0 ? gmv / paid.length : 0;
  const weekly = weeklyBuckets(active);
  const hasSales = orders.length > 0;

  const woo = active.filter((o) => o.channel === "wordpress");
  const ml = active.filter((o) => o.channel === "mercadolivre");
  const byChannel = [
    {
      label: "WooCommerce",
      count: woo.length,
      gmv: woo.filter(isPaid).reduce((s, o) => s + o.totalBrl, 0),
    },
    {
      label: "Mercado Livre",
      count: ml.length,
      gmv: ml.filter(isPaid).reduce((s, o) => s + o.totalBrl, 0),
    },
  ];
  const recent = active.slice(0, 8);

  return (
    <>
      <PageHeader
        eyebrow="Setor Vendas"
        title="Painel de Vendas"
        description="Pedidos, faturamento e ritmo dos canais WooCommerce e Mercado Livre (30 dias)."
        meta={
          <Badge variant="secondary" className="text-xs">
            {active.length} pedidos ativos
          </Badge>
        }
      />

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

      <Section title="Por canal" className="pt-2">
        <div className="grid gap-3 sm:grid-cols-2">
          {byChannel.map((c) => (
            <Block key={c.label} className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-sm font-semibold">{c.label}</span>
                <span className="text-xs text-muted-foreground">
                  {c.count} pedido(s)
                </span>
              </div>
              <span className="num-tabular text-lg font-semibold">
                {fmtBrl(c.gmv)}
              </span>
            </Block>
          ))}
        </div>
      </Section>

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
          <div className="border-t border-border/50 p-3">
            <Link
              href="/sales/orders"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Ver todos os pedidos
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </Block>
      </Section>
    </>
  );
}
