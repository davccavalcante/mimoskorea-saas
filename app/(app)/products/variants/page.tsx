import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";

export const metadata: Metadata = { title: "Variantes" };

export default async function VariantsPage() {
  await connection();
  const products = await loadProductsSnapshot();

  // Groups by `referencia` when filled; otherwise by raw name.
  const groups = new Map<
    string,
    { ref: string; name: string; sample: string; variants: typeof products }
  >();
  for (const p of products) {
    const key = (p.referencia || p.nome || p.cod_produto).trim();
    const g = groups.get(key) ?? {
      ref: p.referencia || "—",
      name: p.nome,
      sample: p.cod_produto,
      variants: [],
    };
    g.variants.push(p);
    groups.set(key, g);
  }
  const grouped = Array.from(groups.values()).filter(
    (g) => g.variants.length > 1,
  );
  const list = [...grouped]
    .sort((a, b) => b.variants.length - a.variants.length)
    .slice(0, 50);

  // Real coverage statistics.
  const groupCount = grouped.length;
  const skusInGroups = grouped.reduce((s, g) => s + g.variants.length, 0);
  const coveragePct =
    products.length > 0 ? (skusInGroups / products.length) * 100 : 0;
  const largest = list[0]?.variants.length ?? 0;

  return (
    <>
      <PageHeader
        eyebrow="Catálogo › Variantes"
        title="Grupos de variantes"
        description="SKUs agrupados pelo campo de referência do Linx (ou pelo nome quando a referência está vazia). Top 50 grupos com 2 ou mais variantes."
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Grupos de variantes"
              valueText={groupCount.toLocaleString("pt-BR")}
              caption="2+ SKUs"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="SKUs agrupados"
              valueText={skusInGroups.toLocaleString("pt-BR")}
              caption={`de ${products.length.toLocaleString("pt-BR")} no catálogo`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Cobertura"
              valueText={`${coveragePct.toFixed(1)}%`}
              caption="SKUs em algum grupo"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Maior grupo"
              valueText={largest.toLocaleString("pt-BR")}
              caption="variantes no top 1"
              size="md"
            />
          </Block>
        </div>
      </Section>
      <Section className="pt-4">
        <Block padded={false} className="overflow-hidden">
          {list.length === 0 ? (
            <p className="p-12 text-center text-sm text-muted-foreground">
              Nenhum agrupamento detectado. O Linx Lite não preenche a
              referência para todos os SKUs.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Referência</th>
                    <th className="px-4 py-2 font-medium">Nome</th>
                    <th className="px-4 py-2 font-medium text-right">
                      Variantes
                    </th>
                    <th className="px-4 py-2 font-medium">SKUs</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((g) => (
                    <tr key={g.sample} className="border-b border-border/50">
                      <td className="px-4 py-2 font-mono text-xs">{g.ref}</td>
                      <td className="max-w-[280px] truncate px-4 py-2">
                        {g.name}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs"
                        >
                          {g.variants.length}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 font-mono text-xs">
                        {g.variants.slice(0, 5).map((v) => (
                          <Link
                            key={v.cod_produto}
                            href={`/products/${encodeURIComponent(v.cod_produto)}`}
                            className="mr-2 hover:underline"
                          >
                            {v.cod_produto}
                          </Link>
                        ))}
                        {g.variants.length > 5 ? (
                          <span className="text-muted-foreground">
                            +{g.variants.length - 5}
                          </span>
                        ) : null}
                      </td>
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
