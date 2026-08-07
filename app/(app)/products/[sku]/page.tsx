import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  loadProductsSnapshot,
  loadProductTablesSnapshot,
  loadProductWarehousesSnapshot,
} from "@/lib/integrations/linx/snapshot";

export const metadata: Metadata = { title: "Detalhe do produto" };

interface SkuPageProps {
  params: Promise<{ sku: string }>;
}

export default async function SkuPage({ params }: SkuPageProps) {
  const { sku } = await params;
  const decoded = decodeURIComponent(sku);

  const [products, tables, warehouses] = await Promise.all([
    loadProductsSnapshot(),
    loadProductTablesSnapshot(),
    loadProductWarehousesSnapshot(),
  ]);

  const product = products.find((p) => p.cod_produto === decoded);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        eyebrow="Catálogo › Produto"
        title={product.nome}
        description={`SKU ${product.cod_produto} · ${product.desc_setor || "sem setor"} · ${product.desc_marca || "sem marca"}`}
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/products" className="gap-1.5">
              <ArrowLeft className="size-4" aria-hidden /> Voltar ao catálogo
            </Link>
          </Button>
        }
        meta={
          product.desativado === "S" ? (
            <Badge variant="outline" className="text-muted-foreground">
              Inativo
            </Badge>
          ) : (
            <Badge variant="secondary">Ativo</Badge>
          )
        }
      />

      <Section title="Dados gerais" className="pt-4">
        <Block>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-3 lg:grid-cols-4">
            <Field label="Código" value={product.cod_produto} mono />
            <Field label="Código de barras" value={product.cod_barra} mono />
            <Field label="Referência" value={product.referencia} mono />
            <Field label="NCM" value={product.ncm} mono />
            <Field label="Unidade" value={product.unidade} />
            <Field label="Setor" value={product.desc_setor} />
            <Field label="Linha" value={product.desc_linha} />
            <Field label="Marca" value={product.desc_marca} />
            <Field label="Coleção" value={product.desc_colecao} />
            <Field label="Cor" value={product.desc_cor} />
            <Field label="Tamanho" value={product.desc_tamanho} />
            <Field label="Peso líquido (kg)" value={product.peso_liquido} />
            <Field label="Peso bruto (kg)" value={product.peso_bruto} />
            <Field label="Atualizado em" value={product.dt_update} />
          </dl>
        </Block>
      </Section>

      <Section title="Tabelas de preço" description="LinxProdutosTabelas">
        <Block padded={false} className="overflow-hidden">
          {tables.length === 0 ? (
            <IntegrationEmpty
              channels={["Linx Microvix"]}
              message="Snapshot de tabelas de preço não populado."
              className="border-0 py-10"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {Object.keys(tables[0]!).map((k) => (
                      <th key={k} className="px-4 py-2 font-medium">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tables.map((t, idx) => (
                    <tr key={idx} className="border-b border-border/50">
                      {Object.values(t).map((v, i) => (
                        <td key={i} className="px-4 py-2 text-muted-foreground">
                          {String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>

      <Section title="Estoque por depósito" description="LinxProdutosDepositos">
        <Block padded={false} className="overflow-hidden">
          {warehouses.length === 0 ? (
            <IntegrationEmpty
              channels={["Linx Microvix"]}
              message="Snapshot de depósitos não populado."
              className="border-0 py-10"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {Object.keys(warehouses[0]!).map((k) => (
                      <th key={k} className="px-4 py-2 font-medium">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {warehouses.map((w, idx) => (
                    <tr key={idx} className="border-b border-border/50">
                      {Object.values(w).map((v, i) => (
                        <td key={i} className="px-4 py-2 text-muted-foreground">
                          {String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>
    </>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | undefined;
  mono?: boolean;
}) {
  const display = value && value.length > 0 ? value : "—";
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className={mono ? "font-mono text-xs" : "text-sm"}>{display}</dd>
    </div>
  );
}
