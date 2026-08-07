import { CheckCircle, Question, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listProducts as wooListProducts } from "@/lib/integrations/wordpress/client";

export const metadata: Metadata = {
  title: "Sincronização de estoque cross-canal",
};

/**
 * Product x channel matrix. Visualizes the root problem: SKUs sold online
 * that do not exist in Linx.
 *
 * Linx: snapshot (8523 SKUs).
 * Woo: published products (presence by SKU).
 * ML: SKUs found in recent orders (proxy; a full listing enumeration
 *      requires an additional scope).
 * Amazon, Shopee: awaiting integration.
 */
export default async function StockSyncPage() {
  await connection();
  const [linx, wooResult, mlResult] = await Promise.all([
    loadProductsSnapshot(),
    wooListProducts({ perPage: 100 })
      .then((products) => ({ ok: true as const, products }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
    mlListOrders({ limit: 50 })
      .then((orders) => ({ ok: true as const, orders }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
  ]);

  const linxBySkuLower = new Map(
    linx.map((p) => [p.cod_produto.toLowerCase(), p]),
  );
  const linxSkus = new Set(linx.map((p) => p.cod_produto));

  const wooSkus = wooResult.ok
    ? new Set(wooResult.products.map((p) => p.sku).filter(Boolean))
    : new Set<string>();
  const mlSkus = mlResult.ok
    ? new Set(
        mlResult.orders.flatMap(
          (o) =>
            o.order_items
              .map((li) => li.item.seller_sku)
              .filter(Boolean) as string[],
        ),
      )
    : new Set<string>();

  // Universe: union of all detected SKUs.
  const allSkus = new Set<string>([...linxSkus, ...wooSkus, ...mlSkus]);
  const rows = Array.from(allSkus).map((sku) => {
    const linxItem = linxBySkuLower.get(sku.toLowerCase());
    return {
      sku,
      name: linxItem?.nome ?? "—",
      inLinx: linxSkus.has(sku),
      inWoo: wooSkus.has(sku),
      inMl: mlSkus.has(sku),
    };
  });
  // Prioritize divergences (sold online without Linx).
  rows.sort((a, b) => {
    const da = !a.inLinx && (a.inWoo || a.inMl) ? 0 : 1;
    const db = !b.inLinx && (b.inWoo || b.inMl) ? 0 : 1;
    return da - db;
  });

  const divergentCount = rows.filter(
    (r) => !r.inLinx && (r.inWoo || r.inMl),
  ).length;

  return (
    <>
      <PageHeader
        eyebrow="Catálogo › Cross-canal"
        title="Sincronização de estoque"
        description="Visualização do problema-raiz: SKUs vendidos online ausentes do ERP Linx."
        meta={
          divergentCount > 0 ? (
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> {divergentCount}{" "}
              divergências
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1.5">
              <CheckCircle className="size-3.5" aria-hidden /> Sem divergências
              detectadas
            </Badge>
          )
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-5">
          <ChannelCard
            label="Linx (ERP)"
            count={linx.length}
            status="connected"
            note="snapshot"
          />
          <ChannelCard
            label="WooCommerce"
            count={wooResult.ok ? wooResult.products.length : null}
            status={wooResult.ok ? "connected" : "error"}
            note={wooResult.ok ? "produtos publicados" : "API indisponível"}
          />
          <ChannelCard
            label="Mercado Livre"
            count={mlResult.ok ? mlSkus.size : null}
            status={mlResult.ok ? "connected" : "error"}
            note={mlResult.ok ? "SKUs em pedidos 30d" : "OAuth indisponível"}
          />
          <ChannelCard
            label="Amazon"
            count={null}
            status="pending"
            note="aguarda envs"
          />
          <ChannelCard
            label="Shopee"
            count={null}
            status="pending"
            note="aguarda OAuth"
          />
        </div>
      </Section>

      <Section
        title="Matriz SKU × Canal"
        description="Top 200 SKUs com pelo menos uma divergência ou ausência."
      >
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">SKU</th>
                  <th className="px-4 py-2 font-medium">Nome (Linx)</th>
                  <th className="px-4 py-2 font-medium text-center">Linx</th>
                  <th className="px-4 py-2 font-medium text-center">Woo</th>
                  <th className="px-4 py-2 font-medium text-center">ML</th>
                  <th className="px-4 py-2 font-medium text-center">Amazon</th>
                  <th className="px-4 py-2 font-medium text-center">Shopee</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 200).map((r) => {
                  const divergent = !r.inLinx && (r.inWoo || r.inMl);
                  return (
                    <tr
                      key={r.sku}
                      className={
                        divergent
                          ? "border-b border-border/50 bg-destructive/5"
                          : "border-b border-border/50"
                      }
                    >
                      <td className="px-4 py-2 font-mono text-xs">{r.sku}</td>
                      <td className="max-w-[320px] truncate px-4 py-2">
                        {r.name}
                      </td>
                      <PresenceCell present={r.inLinx} />
                      <PresenceCell present={r.inWoo} muted={!wooResult.ok} />
                      <PresenceCell present={r.inMl} muted={!mlResult.ok} />
                      <PresenceCell present={false} muted />
                      <PresenceCell present={false} muted />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
            {rows.length.toLocaleString("pt-BR")} SKUs no total. Linhas em
            vermelho indicam SKU vendido online sem cadastro no Linx, sintoma do
            problema-raiz.
          </p>
        </Block>
      </Section>
    </>
  );
}

function ChannelCard({
  label,
  count,
  status,
  note,
}: {
  label: string;
  count: number | null;
  status: "connected" | "error" | "pending";
  note: string;
}) {
  return (
    <Block>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold">
        {count !== null ? count.toLocaleString("pt-BR") : "—"}
      </p>
      <Badge
        variant={
          status === "connected"
            ? "secondary"
            : status === "error"
              ? "destructive"
              : "outline"
        }
        className="mt-1 text-xs"
      >
        {note}
      </Badge>
    </Block>
  );
}

function PresenceCell({
  present,
  muted,
}: {
  present: boolean;
  muted?: boolean;
}) {
  if (muted) {
    return (
      <td className="px-4 py-2 text-center">
        <Question
          className="mx-auto size-4 text-muted-foreground/50"
          aria-hidden
        />
      </td>
    );
  }
  return (
    <td className="px-4 py-2 text-center">
      {present ? (
        <CheckCircle className="mx-auto size-4 text-success" aria-hidden />
      ) : (
        <Warning className="mx-auto size-4 text-destructive" aria-hidden />
      )}
    </td>
  );
}
