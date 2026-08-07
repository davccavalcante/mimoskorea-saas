import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOrder } from "@/lib/integrations/mercadolivre/client";

export const metadata: Metadata = { title: "Pedido Mercado Livre" };

interface Props {
  params: Promise<{ id: string }>;
}

export default async function MlOrderDetailPage({ params }: Props) {
  const { id } = await params;
  const orderId = Number.parseInt(id, 10);
  if (!Number.isFinite(orderId) || orderId <= 0) notFound();

  let order: Awaited<ReturnType<typeof getOrder>>;
  try {
    order = await getOrder(orderId);
  } catch {
    notFound();
  }

  const itemsCount = order.order_items.reduce((s, li) => s + li.quantity, 0);

  return (
    <>
      <PageHeader
        eyebrow={`Vendas › Mercado Livre › #${order.id}`}
        title={`Pedido ML #${order.id}`}
        description={`Criado em ${new Date(order.date_created).toLocaleString("pt-BR")} · ${itemsCount} item(ns)`}
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/sales/mercadolivre" className="gap-1.5">
              <ArrowLeft className="size-4" aria-hidden /> Voltar
            </Link>
          </Button>
        }
        meta={<Badge variant="outline">{order.status}</Badge>}
      />

      <Section title="Itens" className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Item</th>
                <th className="px-4 py-2 font-medium">SKU</th>
                <th className="px-4 py-2 font-medium text-right">Qtd</th>
                <th className="px-4 py-2 font-medium text-right">Unit</th>
                <th className="px-4 py-2 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {order.order_items.map((li, idx) => (
                <tr
                  key={`${li.item.id}-${idx}`}
                  className="border-b border-border/50"
                >
                  <td className="px-4 py-2">
                    <p className="font-medium">{li.item.title}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {li.item.id}
                    </p>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                    {li.item.seller_sku || "—"}
                  </td>
                  <td className="px-4 py-2 text-right">{li.quantity}</td>
                  <td className="px-4 py-2 text-right">{brl(li.unit_price)}</td>
                  <td className="px-4 py-2 text-right font-medium">
                    {brl(li.unit_price * li.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>
      </Section>

      <Section title="Totais" className="pt-4">
        <Block>
          <dl className="grid gap-y-2 gap-x-10 text-sm md:grid-cols-2">
            <Row
              label="Total do pedido"
              value={brl(order.total_amount)}
              strong
            />
            <Row label="Moeda" value={order.currency_id} />
            <Row
              label="Comprador"
              value={order.buyer?.nickname || `#${order.buyer?.id ?? "—"}`}
            />
          </dl>
        </Block>
      </Section>
    </>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? "font-semibold" : ""}>{value}</dd>
    </div>
  );
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
