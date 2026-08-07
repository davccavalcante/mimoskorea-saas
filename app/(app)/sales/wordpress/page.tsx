import { Storefront, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import { listOrders } from "@/lib/integrations/wordpress/client";
import { type WooOrderRow, WordpressOrdersTable } from "./orders-table";

export const metadata: Metadata = { title: "WooCommerce · Vendas" };

export default async function SalesWordpressPage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const ordersResult = await listOrders({ after: since, perPage: 100 })
    .then((orders) => ({ ok: true as const, orders }))
    .catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : "erro",
    }));

  const products = await loadProductsSnapshot();
  const linxSkus = new Set(products.map((p) => p.cod_produto));

  if (!ordersResult.ok) {
    return (
      <>
        <PageHeader
          eyebrow="Canais › Vendas › WooCommerce"
          title="mimoskorea.com.br"
          description="WordPress + WooCommerce. Loja própria da MKD."
          meta={
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> API indisponível
            </Badge>
          }
        />
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["WooCommerce REST v3"]}
              message={`Erro: ${ordersResult.error}`}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  const { orders } = ordersResult;
  const gmv = orders.reduce((sum, o) => sum + Number(o.total ?? "0"), 0);
  const divergent = orders.flatMap((o) =>
    o.line_items
      .filter((li) => li.sku && !linxSkus.has(li.sku))
      .map((li) => ({
        orderId: o.id,
        orderNumber: o.number,
        sku: li.sku,
        name: li.name,
      })),
  );

  return (
    <>
      <PageHeader
        eyebrow="Canais › Vendas › WooCommerce"
        title="mimoskorea.com.br"
        description="WordPress + WooCommerce. Loja própria da MKD."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link href="/sales/wordpress/products">Ver produtos</Link>
          </Button>
        }
        meta={
          <Badge variant="secondary" className="gap-1.5">
            <Storefront className="size-3.5" aria-hidden /> {orders.length}{" "}
            pedidos / 30d
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Pedidos (30d)
            </p>
            <p className="mt-1 text-2xl font-semibold">{orders.length}</p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              GMV (30d)
            </p>
            <p className="mt-1 text-2xl font-semibold">
              R${" "}
              {gmv.toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Divergências de SKU
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {divergent.length}
              {divergent.length > 0 ? (
                <Badge variant="destructive" className="ml-2 align-middle">
                  fora do Linx
                </Badge>
              ) : null}
            </p>
            <p className="text-xs text-muted-foreground">
              SKUs vendidos sem cadastro no snapshot Linx.
            </p>
          </Block>
        </div>
      </Section>

      {divergent.length > 0 ? (
        <Section
          title="SKUs vendidos sem cadastro no Linx"
          description="Sintoma do problema-raiz operacional: vendas online de produtos que não existem no ERP."
        >
          <Block padded={false} className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Pedido</th>
                  <th className="px-4 py-2 font-medium">SKU</th>
                  <th className="px-4 py-2 font-medium">Produto</th>
                </tr>
              </thead>
              <tbody>
                {divergent.slice(0, 50).map((d, i) => (
                  <tr
                    key={`${d.orderId}-${d.sku}-${i}`}
                    className="border-b border-border/50"
                  >
                    <td className="px-4 py-2 font-mono text-xs">
                      #{d.orderNumber}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-destructive">
                      {d.sku}
                    </td>
                    <td className="px-4 py-2">{d.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {divergent.length > 50 ? (
              <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
                +{divergent.length - 50} divergências adicionais não exibidas.
              </p>
            ) : null}
          </Block>
        </Section>
      ) : null}

      <Section
        title="Pedidos recentes"
        description="Últimos 30 dias, ordenados por data."
      >
        <Block padded={false} className="overflow-hidden">
          <div className="p-4">
            <WordpressOrdersTable
              rows={orders.map<WooOrderRow>((o) => ({
                id: o.id,
                number: o.number,
                customer: o.billing
                  ? `${o.billing.first_name} ${o.billing.last_name}`.trim() ||
                    "—"
                  : "—",
                status: o.status,
                itemCount: o.line_items.length,
                total: Number(o.total),
                currency: o.currency,
                date: o.date_created,
              }))}
            />
          </div>
        </Block>
      </Section>
    </>
  );
}
