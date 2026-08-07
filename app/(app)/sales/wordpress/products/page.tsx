import { ArrowLeft, Storefront, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listAllProducts } from "@/lib/integrations/wordpress/client";

export const metadata: Metadata = { title: "Produtos WooCommerce" };

export default async function WooProductsPage() {
  await connection();
  const result = await listAllProducts({ maxPages: 10 })
    .then((products) => ({ ok: true as const, products }))
    .catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : "erro",
    }));

  if (!result.ok) {
    return (
      <>
        <PageHeader
          eyebrow="Canais › WooCommerce › Produtos"
          title="Catálogo Woo"
          description="Produtos publicados na loja mimoskorea.com.br."
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/sales/wordpress" className="gap-1.5">
                <ArrowLeft className="size-4" aria-hidden /> Voltar
              </Link>
            </Button>
          }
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
              message={`Erro: ${result.error}`}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  const { products } = result;
  const inStock = products.filter((p) => p.stock_status === "instock").length;
  const outOfStock = products.length - inStock;

  return (
    <>
      <PageHeader
        eyebrow="Canais › WooCommerce › Produtos"
        title="Catálogo Woo"
        description={`${products.length} produtos publicados · ${inStock} em estoque · ${outOfStock} sem estoque`}
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/sales/wordpress" className="gap-1.5">
              <ArrowLeft className="size-4" aria-hidden /> Voltar
            </Link>
          </Button>
        }
        meta={
          <Badge variant="secondary" className="gap-1.5">
            <Storefront className="size-3.5" aria-hidden /> {products.length}{" "}
            SKUs
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.map((p) => {
            const cover = p.images[0];
            const price = Number(p.price || p.regular_price || "0");
            return (
              <article
                key={p.id}
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-card transition hover:border-foreground/40"
              >
                <div className="relative aspect-square overflow-hidden bg-muted">
                  {cover?.src ? (
                    <img
                      src={cover.src}
                      alt={cover.alt || p.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                      sem foto
                    </div>
                  )}
                  {p.stock_status !== "instock" ? (
                    <Badge
                      variant="destructive"
                      className="absolute left-2 top-2 text-[10px]"
                    >
                      sem estoque
                    </Badge>
                  ) : typeof p.stock_quantity === "number" ? (
                    <Badge
                      variant="secondary"
                      className="absolute left-2 top-2 text-[10px]"
                    >
                      {p.stock_quantity} un
                    </Badge>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <h3 className="line-clamp-2 text-sm font-medium leading-tight">
                    {p.name}
                  </h3>
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {p.sku || "—"}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="text-sm font-semibold">
                      {price > 0
                        ? price.toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })
                        : "—"}
                    </span>
                    {p.permalink ? (
                      <a
                        href={p.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-muted-foreground underline-offset-4 hover:underline"
                      >
                        ver loja
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {products.length === 0 ? (
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["WooCommerce"]}
              message="Nenhum produto publicado retornado."
              className="border-0 py-16"
            />
          </Block>
        ) : null}
      </Section>
    </>
  );
}
