import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listOrders as wooListOrders } from "@/lib/integrations/wordpress/client";
import { OrdersTable, type UnifiedOrderRow } from "./orders-table";

export const metadata: Metadata = { title: "Pedidos unificados" };

interface OrdersPageProps {
  searchParams: Promise<{ channel?: string; status?: string; q?: string }>;
}

export default async function SalesOrdersPage({
  searchParams,
}: OrdersPageProps) {
  await connection();
  const sp = await searchParams;
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [woo, ml] = await Promise.all([
    wooListOrders({ after: since, perPage: 100 }).catch(() => []),
    mlListOrders({ since, limit: 50 }).catch(() => []),
  ]);

  const orders: UnifiedOrderRow[] = [
    ...woo.map((o) => ({
      channel: "woocommerce",
      id: String(o.id),
      status: o.status,
      customer: o.billing
        ? `${o.billing.first_name} ${o.billing.last_name}`.trim() || "—"
        : "—",
      total: Number(o.total),
      currency: o.currency,
      date: o.date_created,
    })),
    ...ml.map((o) => ({
      channel: "mercadolivre",
      id: String(o.id),
      status: o.status,
      customer: o.buyer?.nickname || "—",
      total: Number(o.total_amount),
      currency: o.currency_id,
      date: o.date_created,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const filtered = orders.filter((o) => {
    if (sp.channel && o.channel !== sp.channel) return false;
    if (sp.status && o.status !== sp.status) return false;
    if (sp.q) {
      const hay = `${o.id} ${o.customer} ${o.status}`.toLowerCase();
      if (!hay.includes(sp.q.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <>
      <PageHeader
        eyebrow="Vendas › Pedidos"
        title="Pedidos unificados (30d)"
        description="Cross-canal Woo + ML, ordenados por data. Filtros por canal/status/busca."
        meta={
          <Badge variant="secondary" className="text-xs">
            {filtered.length} resultado(s)
          </Badge>
        }
      />

      <Section className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <form
            action="/sales/orders"
            className="flex flex-col gap-3 border-b border-border p-4 md:flex-row"
          >
            <Input
              type="search"
              name="q"
              placeholder="Buscar pedido, cliente ou status..."
              defaultValue={sp.q ?? ""}
              className="flex-1"
            />
            <select
              name="channel"
              aria-label="Filtrar por canal"
              defaultValue={sp.channel ?? ""}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="">Todos canais</option>
              <option value="woocommerce">WooCommerce</option>
              <option value="mercadolivre">Mercado Livre</option>
            </select>
            <Input
              type="text"
              name="status"
              placeholder="status"
              defaultValue={sp.status ?? ""}
              className="md:w-32"
            />
            <Button type="submit" size="sm">
              Filtrar
            </Button>
          </form>

          <div className="p-4">
            <OrdersTable orders={filtered} />
          </div>
        </Block>
      </Section>
    </>
  );
}
