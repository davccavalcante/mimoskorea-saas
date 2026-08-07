import { Star, Storefront, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import {
  getReputation,
  listOrders,
} from "@/lib/integrations/mercadolivre/client";
import { MercadolivreOrdersTable, type MlOrderRow } from "./orders-table";

export const metadata: Metadata = { title: "Mercado Livre · Vendas" };

export default async function SalesMercadoLivrePage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [ordersResult, reputationResult, products] = await Promise.all([
    listOrders({ since, limit: 50 })
      .then((orders) => ({ ok: true as const, orders }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
    getReputation()
      .then((rep) => ({ ok: true as const, rep }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
    loadProductsSnapshot(),
  ]);

  const linxSkus = new Set(products.map((p) => p.cod_produto));

  if (!ordersResult.ok) {
    return (
      <>
        <PageHeader
          eyebrow="Canais › Vendas › Mercado Livre"
          title="Mercado Livre Brasil"
          description="Marketplace MELI. Refresh token OAuth pode estar expirado."
          meta={
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> API indisponível
            </Badge>
          }
        />
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["Mercado Livre Marketplace API"]}
              message={`Erro: ${ordersResult.error}`}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  const { orders } = ordersResult;
  const gmv = orders.reduce((sum, o) => sum + Number(o.total_amount ?? 0), 0);
  const divergent = orders.flatMap((o) =>
    o.order_items
      .filter(
        (li) => li.item.seller_sku && !linxSkus.has(String(li.item.seller_sku)),
      )
      .map((li) => ({
        orderId: o.id,
        sku: String(li.item.seller_sku),
        name: li.item.title,
      })),
  );

  return (
    <>
      <PageHeader
        eyebrow="Canais › Vendas › Mercado Livre"
        title="Mercado Livre Brasil"
        description="Marketplace MELI."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link href="/sales/mercadolivre/products">Ver anúncios</Link>
          </Button>
        }
        meta={
          <Badge variant="secondary" className="channel-ml gap-1.5">
            <Storefront className="size-3.5" aria-hidden /> {orders.length}{" "}
            pedidos / 30d
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Pedidos
            </p>
            <p className="mt-1 text-2xl font-semibold">{orders.length}</p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              GMV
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
              Divergências
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {divergent.length}
              {divergent.length > 0 ? (
                <Badge variant="destructive" className="ml-2 align-middle">
                  fora do Linx
                </Badge>
              ) : null}
            </p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Reputação
            </p>
            <p className="mt-1 flex items-center gap-1 text-2xl font-semibold">
              <Star className="size-5 text-success" aria-hidden />
              {reputationResult.ok
                ? (reputationResult.rep.level_id ?? "—")
                : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {reputationResult.ok
                ? (reputationResult.rep.power_seller_status ??
                  "sem PowerSeller")
                : "reputação indisponível"}
            </p>
          </Block>
        </div>
      </Section>

      {divergent.length > 0 ? (
        <Section
          title="SKUs vendidos sem cadastro no Linx"
          description="MELI item.seller_sku ausente no snapshot Linx."
        >
          <Block padded={false} className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Pedido</th>
                  <th className="px-4 py-2 font-medium">SKU</th>
                  <th className="px-4 py-2 font-medium">Anúncio</th>
                </tr>
              </thead>
              <tbody>
                {divergent.slice(0, 50).map((d, i) => (
                  <tr
                    key={`${d.orderId}-${d.sku}-${i}`}
                    className="border-b border-border/50"
                  >
                    <td className="px-4 py-2 font-mono text-xs">
                      #{d.orderId}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-destructive">
                      {d.sku}
                    </td>
                    <td className="px-4 py-2">{d.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>
        </Section>
      ) : null}

      <Section title="Pedidos recentes" description="Últimos 30 dias.">
        <Block padded={false} className="overflow-hidden">
          <div className="p-4">
            <MercadolivreOrdersTable
              rows={orders.map<MlOrderRow>((o) => ({
                id: o.id,
                buyer: o.buyer?.nickname || "—",
                status: o.status,
                itemCount: o.order_items.length,
                total: Number(o.total_amount),
                currency: o.currency_id,
                date: o.date_created,
              }))}
            />
          </div>
        </Block>
      </Section>
    </>
  );
}
