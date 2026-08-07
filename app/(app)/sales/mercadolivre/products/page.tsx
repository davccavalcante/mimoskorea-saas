import { ArrowLeft, Storefront, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listSellerItems } from "@/lib/integrations/mercadolivre/client";

export const metadata: Metadata = { title: "Produtos Mercado Livre" };

export default async function MlProductsPage() {
  await connection();
  const result = await listSellerItems(80)
    .then((items) => ({ ok: true as const, items }))
    .catch((err) => ({
      ok: false as const,
      error: err instanceof Error ? err.message : "erro",
    }));

  if (!result.ok) {
    return (
      <>
        <PageHeader
          eyebrow="Canais › Mercado Livre › Produtos"
          title="Anúncios ML"
          description="Catálogo do seller MKD."
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/sales/mercadolivre" className="gap-1.5">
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
              channels={["Mercado Livre"]}
              message={`Erro: ${result.error}`}
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  const { items } = result;
  const active = items.filter((i) => i.status === "active").length;

  return (
    <>
      <PageHeader
        eyebrow="Canais › Mercado Livre › Produtos"
        title="Anúncios ML"
        description={`${items.length} anúncios · ${active} ativos`}
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/sales/mercadolivre" className="gap-1.5">
              <ArrowLeft className="size-4" aria-hidden /> Voltar
            </Link>
          </Button>
        }
        meta={
          <Badge variant="secondary" className="gap-1.5">
            <Storefront className="size-3.5" aria-hidden /> {items.length}{" "}
            anúncios
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((p) => {
            const cover =
              p.pictures[0]?.secure_url || p.pictures[0]?.url || p.thumbnail;
            return (
              <article
                key={p.id}
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-card transition hover:border-foreground/40"
              >
                <div className="relative aspect-square overflow-hidden bg-muted">
                  {cover ? (
                    <img
                      src={cover}
                      alt={p.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                      sem foto
                    </div>
                  )}
                  {p.status && p.status !== "active" ? (
                    <Badge
                      variant="outline"
                      className="absolute left-2 top-2 text-[10px]"
                    >
                      {p.status}
                    </Badge>
                  ) : typeof p.available_quantity === "number" ? (
                    <Badge
                      variant="secondary"
                      className="absolute left-2 top-2 text-[10px]"
                    >
                      {p.available_quantity} un
                    </Badge>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <h3 className="line-clamp-2 text-sm font-medium leading-tight">
                    {p.title}
                  </h3>
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {p.seller_sku || p.id}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="text-sm font-semibold">
                      {p.price.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: p.currency_id || "BRL",
                      })}
                    </span>
                    {p.permalink ? (
                      <a
                        href={p.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-muted-foreground underline-offset-4 hover:underline"
                      >
                        ver ML
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {items.length === 0 ? (
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["Mercado Livre"]}
              message="Nenhum anúncio retornado."
              className="border-0 py-16"
            />
          </Block>
        ) : null}
      </Section>
    </>
  );
}
