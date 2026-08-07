import { Package } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import {
  type DashOrder,
  fetchOrders,
  fmtBrl,
  isCancelled,
} from "@/lib/dashboard/sector-data";

export const metadata: Metadata = { title: "Envios" };

/** Woo: paid and awaiting dispatch (MKD ships directly). */
const WOO_TO_SHIP = new Set(["processing", "on-hold"]);

export default async function ShipmentsPage() {
  await connection();
  const orders = await fetchOrders(30);
  const woo = orders.filter((o) => o.channel === "wordpress");
  const ml = orders.filter((o) => o.channel === "mercadolivre");

  const toShip = woo
    .filter((o) => WOO_TO_SHIP.has(o.status))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const completed = woo.filter((o) => o.status === "completed").length;
  const cancelled = orders.filter(isCancelled).length;

  const byStatus = (list: DashOrder[]) => {
    const m = new Map<string, number>();
    for (const o of list) m.set(o.status, (m.get(o.status) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const wooStatus = byStatus(woo);
  const mlStatus = byStatus(ml);

  return (
    <>
      <PageHeader
        eyebrow="Logística › Envios"
        title="Expedição de pedidos"
        description="Fila de expedição do WooCommerce (MKD despacha direto) e status por canal nos últimos 30 dias. Logística do Mercado Livre é operada pelo Mercado Envios."
        meta={
          toShip.length > 0 ? (
            <Badge variant="secondary" className="gap-1.5">
              <Package className="size-3.5" aria-hidden /> {toShip.length} a
              despachar
            </Badge>
          ) : (
            <Badge variant="outline">Fila vazia</Badge>
          )
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Pedidos (30d)"
              valueText={orders.length.toLocaleString("pt-BR")}
              caption="Woo + ML"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="A despachar (Woo)"
              valueText={toShip.length.toLocaleString("pt-BR")}
              caption="processing + on-hold"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Concluídos (Woo)"
              valueText={completed.toLocaleString("pt-BR")}
              caption="completed"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Cancelados"
              valueText={cancelled.toLocaleString("pt-BR")}
              caption="Woo + ML"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Fila a despachar (WooCommerce)"
        description="Pedidos pagos aguardando expedição, mais antigos primeiro."
      >
        <Block padded={false} className="overflow-hidden">
          {toShip.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              Nenhum pedido Woo aguardando expedição.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Pedido</th>
                    <th className="px-4 py-2 font-medium">Cliente</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 text-right font-medium">Total</th>
                    <th className="px-4 py-2 font-medium">Data</th>
                  </tr>
                </thead>
                <tbody>
                  {toShip.map((o) => (
                    <tr key={o.number} className="border-b border-border/50">
                      <td className="px-4 py-2 font-mono text-xs">
                        <Link
                          href={`/sales/wordpress/orders/${o.number}`}
                          className="hover:underline"
                        >
                          #{o.number}
                        </Link>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-2 text-xs">
                        {o.customer}
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant="outline" className="text-[10px]">
                          {o.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-right num-tabular">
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
        </Block>
      </Section>

      <Section
        title="Status por canal"
        description="Distribuição dos pedidos nos últimos 30 dias."
        className="pt-2"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <StatusBreakdown
            title="WooCommerce"
            total={woo.length}
            rows={wooStatus}
          />
          <StatusBreakdown
            title="Mercado Livre"
            total={ml.length}
            rows={mlStatus}
            note="Expedição via Mercado Envios"
          />
        </div>
      </Section>
    </>
  );
}

function StatusBreakdown({
  title,
  total,
  rows,
  note,
}: {
  title: string;
  total: number;
  rows: [string, number][];
  note?: string;
}) {
  return (
    <Block>
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        <span className="text-xs text-muted-foreground">{total} pedido(s)</span>
      </div>
      {note ? (
        <p className="mt-0.5 text-[11px] text-muted-foreground">{note}</p>
      ) : null}
      {rows.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          sem pedidos no período
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-1.5">
          {rows.map(([status, count]) => {
            const pct = total > 0 ? (count / total) * 100 : 0;
            return (
              <li key={status} className="flex items-center gap-2 text-xs">
                <span className="w-28 shrink-0 truncate font-mono text-muted-foreground">
                  {status}
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-foreground/70"
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <span className="num-tabular w-14 shrink-0 text-right">
                  {count} · {pct.toFixed(0)}%
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Block>
  );
}
