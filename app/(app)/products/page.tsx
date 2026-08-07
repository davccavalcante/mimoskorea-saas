import { MagnifyingGlass, Package } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import type { LinxProduto } from "@/lib/integrations/linx/types";
import { listAllProductSkus } from "@/lib/integrations/wordpress/client";

export const metadata: Metadata = { title: "Produtos" };

const PAGE_SIZE = 50;

/** Sub-sections of the Products module (previously orphaned, direct URL only). */
const PRODUCT_LINKS: Array<{ href: string; label: string }> = [
  { href: "/products/pricing", label: "Preços por canal" },
  { href: "/products/price-history", label: "Histórico de preço" },
  { href: "/products/stock-sync", label: "Sync cross-canal" },
  { href: "/products/variants", label: "Variantes" },
];

interface ProductsPageProps {
  searchParams: Promise<{
    q?: string;
    page?: string;
    setor?: string;
    marca?: string;
  }>;
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const sp = await searchParams;
  const q = (sp.q ?? "").toLowerCase().trim();
  const setor = sp.setor ?? "";
  const marca = sp.marca ?? "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const [all, wooSkusResult] = await Promise.all([
    loadProductsSnapshot(),
    listAllProductSkus()
      .then((skus) => ({ ok: true as const, skus: new Set(skus) }))
      .catch(() => ({ ok: false as const, skus: new Set<string>() })),
  ]);
  const filtered = filter(all, { q, setor, marca });
  const totalRows = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const setores = uniqueValues(all, "desc_setor").slice(0, 50);
  const marcas = uniqueValues(all, "desc_marca").slice(0, 50);
  const activeCount = all.filter((p) => p.desativado !== "S").length;
  const wooPublishedCount = wooSkusResult.ok
    ? all.filter((p) => wooSkusResult.skus.has(p.cod_produto)).length
    : null;

  return (
    <>
      <PageHeader
        eyebrow="Catálogo unificado"
        title="Produtos"
        description={`Espelho do ERP Linx Microvix. ${all.length.toLocaleString("pt-BR")} SKUs catalogados, ${activeCount.toLocaleString("pt-BR")} ativos${
          wooPublishedCount !== null
            ? `, ${wooPublishedCount.toLocaleString("pt-BR")} publicados na Woo.`
            : "."
        }`}
        meta={
          <Badge variant="secondary" className="gap-1.5">
            <Package className="size-3.5" aria-hidden />{" "}
            {totalRows.toLocaleString("pt-BR")} resultados
          </Badge>
        }
      />

      <Section className="pt-4 pb-0">
        <nav aria-label="Seções de produtos" className="flex flex-wrap gap-2">
          {PRODUCT_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-foreground/40 hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </Section>

      <Section className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <form
            className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center"
            action="/products"
          >
            <div className="relative flex-1">
              <MagnifyingGlass
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                name="q"
                placeholder="Buscar por nome, código ou referência..."
                defaultValue={q}
                className="pl-9"
              />
            </div>
            <select
              name="setor"
              aria-label="Filtrar por setor"
              defaultValue={setor}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="">Todos setores</option>
              {setores.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              name="marca"
              aria-label="Filtrar por marca"
              defaultValue={marca}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="">Todas marcas</option>
              {marcas.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm">
              Filtrar
            </Button>
            {q || setor || marca ? (
              <Button type="button" variant="ghost" size="sm" asChild>
                <Link href="/products">Limpar</Link>
              </Button>
            ) : null}
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">SKU</th>
                  <th className="px-4 py-2.5 font-medium">Nome</th>
                  <th className="px-4 py-2.5 font-medium">Setor</th>
                  <th className="px-4 py-2.5 font-medium">Marca</th>
                  <th className="px-4 py-2.5 font-medium">Coleção</th>
                  <th className="px-4 py-2.5 font-medium">Un.</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-center">Woo</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((p) => (
                  <tr
                    key={p.cod_produto}
                    className="border-b border-border/50 transition hover:bg-muted/40"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs">
                      <Link
                        href={`/products/${encodeURIComponent(p.cod_produto)}`}
                        className="hover:underline"
                      >
                        {p.cod_produto}
                      </Link>
                    </td>
                    <td className="max-w-[420px] truncate px-4 py-2.5">
                      {p.nome}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {p.desc_setor || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {p.desc_marca || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {p.desc_colecao || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {p.unidade}
                    </td>
                    <td className="px-4 py-2.5">
                      {p.desativado === "S" ? (
                        <Badge
                          variant="outline"
                          className="text-muted-foreground"
                        >
                          Inativo
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Ativo</Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center text-xs">
                      {!wooSkusResult.ok ? (
                        <span
                          className="text-muted-foreground/50"
                          title="Woo indisponível"
                        >
                          —
                        </span>
                      ) : wooSkusResult.skus.has(p.cod_produto) ? (
                        <span className="text-success" title="Publicado na Woo">
                          ✓
                        </span>
                      ) : (
                        <span
                          className="text-muted-foreground/60"
                          title="Não publicado"
                        >
                          ·
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {slice.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                Nenhum produto encontrado para os filtros atuais.
              </div>
            ) : null}
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRows={totalRows}
            buildHref={(p) => buildPageHref({ q, setor, marca, page: p })}
          />
        </Block>
      </Section>
    </>
  );
}

function filter(
  rows: LinxProduto[],
  { q, setor, marca }: { q: string; setor: string; marca: string },
): LinxProduto[] {
  if (!q && !setor && !marca) return rows;
  return rows.filter((p) => {
    if (setor && p.desc_setor !== setor) return false;
    if (marca && p.desc_marca !== marca) return false;
    if (q) {
      const haystack =
        `${p.cod_produto} ${p.nome} ${p.referencia ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function uniqueValues(rows: LinxProduto[], key: keyof LinxProduto): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const v = r[key];
    if (typeof v === "string" && v.length > 0) set.add(v);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function buildPageHref(args: {
  q: string;
  setor: string;
  marca: string;
  page: number;
}): string {
  const params = new URLSearchParams();
  if (args.q) params.set("q", args.q);
  if (args.setor) params.set("setor", args.setor);
  if (args.marca) params.set("marca", args.marca);
  if (args.page > 1) params.set("page", String(args.page));
  const qs = params.toString();
  return qs ? `/products?${qs}` : "/products";
}

function Pagination({
  page,
  totalPages,
  totalRows,
  buildHref,
}: {
  page: number;
  totalPages: number;
  totalRows: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, totalRows);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border p-3 text-xs text-muted-foreground md:flex-row">
      <span>
        {start.toLocaleString("pt-BR")}–{end.toLocaleString("pt-BR")} de{" "}
        {totalRows.toLocaleString("pt-BR")}
      </span>
      <div className="flex items-center gap-1">
        <Button asChild variant="ghost" size="sm" disabled={page <= 1}>
          <Link href={buildHref(Math.max(1, page - 1))}>Anterior</Link>
        </Button>
        <span className="px-2">
          Página {page} de {totalPages}
        </span>
        <Button asChild variant="ghost" size="sm" disabled={page >= totalPages}>
          <Link href={buildHref(Math.min(totalPages, page + 1))}>Próxima</Link>
        </Button>
      </div>
    </div>
  );
}
