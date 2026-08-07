import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOrder } from "@/lib/integrations/wordpress/client";

export const metadata: Metadata = { title: "Pedido WooCommerce" };

interface Props {
  params: Promise<{ id: string }>;
}

export default async function WooOrderDetailPage({ params }: Props) {
  const { id } = await params;
  const orderId = Number.parseInt(id, 10);
  if (!Number.isFinite(orderId) || orderId <= 0) notFound();

  let order: Awaited<ReturnType<typeof getOrder>>;
  try {
    order = await getOrder(orderId);
  } catch {
    notFound();
  }

  const itemsCount = order.line_items.reduce((s, li) => s + li.quantity, 0);
  const subtotal = order.line_items.reduce(
    (s, li) => s + Number(li.subtotal || li.total || "0"),
    0,
  );
  const shipping = Number(order.shipping_total ?? "0");
  const discount = Number(order.discount_total ?? "0");

  return (
    <>
      <PageHeader
        eyebrow={`Vendas › WooCommerce › #${order.number}`}
        title={`Pedido #${order.number}`}
        description={`Criado em ${new Date(order.date_created).toLocaleString("pt-BR")} · ${itemsCount} item(ns)`}
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/sales/wordpress" className="gap-1.5">
              <ArrowLeft className="size-4" aria-hidden /> Voltar
            </Link>
          </Button>
        }
        meta={<StatusBadge status={order.status} />}
      />

      <Section title="Itens do pedido" className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Imagem</th>
                  <th className="px-4 py-2 font-medium">Produto</th>
                  <th className="px-4 py-2 font-medium">SKU</th>
                  <th className="px-4 py-2 font-medium text-right">Qtd</th>
                  <th className="px-4 py-2 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.line_items.map((li) => (
                  <tr key={li.id} className="border-b border-border/50">
                    <td className="px-4 py-2">
                      {li.image?.src ? (
                        <img
                          src={li.image.src}
                          alt={li.name}
                          className="size-12 rounded object-cover"
                        />
                      ) : (
                        <div className="size-12 rounded bg-muted" aria-hidden />
                      )}
                    </td>
                    <td className="max-w-[360px] truncate px-4 py-2">
                      {li.name}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                      {li.sku || "—"}
                    </td>
                    <td className="px-4 py-2 text-right">{li.quantity}</td>
                    <td className="px-4 py-2 text-right font-medium">
                      {brl(Number(li.total))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      </Section>

      <Section title="Totais" className="pt-4">
        <Block>
          <dl className="grid gap-y-2 gap-x-10 text-sm md:grid-cols-2">
            <Row label="Subtotal itens" value={brl(subtotal)} />
            <Row label="Frete" value={brl(shipping)} />
            <Row label="Desconto" value={brl(-discount)} />
            <Row
              label="Total do pedido"
              value={brl(Number(order.total))}
              strong
            />
            <Row
              label="Pagamento"
              value={`${order.payment_method_title || order.payment_method || "—"}`}
            />
            <Row label="Moeda" value={order.currency} />
          </dl>
        </Block>
      </Section>

      <Section title="Cliente" className="pt-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Block>
            <p className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
              Cobrança
            </p>
            <AddressBlock
              name={
                `${order.billing?.first_name ?? ""} ${order.billing?.last_name ?? ""}`.trim() ||
                "—"
              }
              email={order.billing?.email}
              phone={order.billing?.phone}
              addr1={order.billing?.address_1}
              addr2={order.billing?.address_2}
              city={order.billing?.city}
              state={order.billing?.state}
              postcode={order.billing?.postcode}
              country={order.billing?.country}
            />
          </Block>
          <Block>
            <p className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
              Entrega
            </p>
            <AddressBlock
              name={
                `${order.shipping?.first_name ?? ""} ${order.shipping?.last_name ?? ""}`.trim() ||
                "—"
              }
              addr1={order.shipping?.address_1}
              addr2={order.shipping?.address_2}
              city={order.shipping?.city}
              state={order.shipping?.state}
              postcode={order.shipping?.postcode}
              country={order.shipping?.country}
            />
          </Block>
        </div>
        {order.customer_note ? (
          <Block className="mt-3">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Nota do cliente
            </p>
            <p className="mt-1 text-sm">{order.customer_note}</p>
          </Block>
        ) : null}
      </Section>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const successStatuses = new Set(["completed", "processing"]);
  const warnStatuses = new Set(["on-hold", "pending"]);
  const errStatuses = new Set(["cancelled", "refunded", "failed", "trash"]);
  if (successStatuses.has(status))
    return <Badge variant="secondary">{status}</Badge>;
  if (warnStatuses.has(status))
    return <Badge variant="outline">{status}</Badge>;
  if (errStatuses.has(status))
    return <Badge variant="destructive">{status}</Badge>;
  return <Badge variant="outline">{status}</Badge>;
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

function AddressBlock(p: {
  name: string;
  email?: string | undefined;
  phone?: string | undefined;
  addr1?: string | undefined;
  addr2?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  postcode?: string | undefined;
  country?: string | undefined;
}) {
  return (
    <div className="text-sm">
      <p className="font-medium">{p.name}</p>
      {p.email ? <p className="text-muted-foreground">{p.email}</p> : null}
      {p.phone ? <p className="text-muted-foreground">{p.phone}</p> : null}
      {p.addr1 ? <p>{p.addr1}</p> : null}
      {p.addr2 ? <p>{p.addr2}</p> : null}
      <p className="text-muted-foreground">
        {[p.city, p.state, p.postcode, p.country].filter(Boolean).join(" · ") ||
          "—"}
      </p>
    </div>
  );
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
