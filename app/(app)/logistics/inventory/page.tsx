import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import {
  loadProductsSnapshot,
  loadProductWarehousesSnapshot,
} from "@/lib/integrations/linx/snapshot";

export const metadata: Metadata = { title: "Inventário multi-canal" };

export default async function LogisticsInventoryPage() {
  await connection();
  const [products, warehouses] = await Promise.all([
    loadProductsSnapshot(),
    loadProductWarehousesSnapshot(),
  ]);

  const active = products.filter((p) => p.desativado !== "S");
  const inactive = products.length - active.length;

  return (
    <>
      <PageHeader
        eyebrow="Logística › Inventário"
        title="Inventário consolidado"
        description="Snapshot Linx + estoque por depósito. Reflete estoque do ERP; estoque por canal aparece em /products/stock-sync."
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              SKUs ativos
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {active.length.toLocaleString("pt-BR")}
            </p>
            <p className="text-xs text-muted-foreground">{inactive} inativos</p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Depósitos Linx
            </p>
            <p className="mt-1 text-2xl font-semibold">{warehouses.length}</p>
            <p className="text-xs text-muted-foreground">
              snapshot LinxProdutosDepositos
            </p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Setores únicos
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {new Set(products.map((p) => p.desc_setor || "—")).size}
            </p>
            <p className="text-xs text-muted-foreground">por desc_setor</p>
          </Block>
        </div>
      </Section>

      <Section
        title="Depósitos Linx"
        description="Cobertura atual da chave Lite."
      >
        <Block padded={false} className="overflow-hidden">
          {warehouses.length === 0 ? (
            <IntegrationEmpty
              channels={["Linx LinxProdutosDepositos"]}
              message="Snapshot vazio ou não populado."
              className="border-0 py-12"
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
                  {warehouses.map((w, i) => (
                    <tr key={i} className="border-b border-border/50">
                      {Object.values(w).map((v, j) => (
                        <td key={j} className="px-4 py-2 text-muted-foreground">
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

      <Section title="Top setores" description="Distribuição por setor.">
        <Block padded={false} className="overflow-hidden">
          <ul className="divide-y divide-border/50">
            {topBy(products, (p) => p.desc_setor || "—", 10).map(
              ({ key, count }) => {
                const total = products.length;
                const pct = (count / total) * 100;
                return (
                  <li
                    key={key}
                    className="flex items-center gap-3 px-4 py-3 text-sm"
                  >
                    <span className="w-40 truncate">{key}</span>
                    <div className="relative h-5 flex-1 overflow-hidden rounded bg-muted/30">
                      <div
                        className="absolute inset-y-0 left-0 bg-primary/80"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      {count.toLocaleString("pt-BR")}
                    </Badge>
                    <span className="w-12 text-right font-mono text-[11px] text-muted-foreground">
                      {pct.toFixed(1)}%
                    </span>
                  </li>
                );
              },
            )}
          </ul>
        </Block>
      </Section>
    </>
  );
}

function topBy<T>(
  items: T[],
  keyFn: (x: T) => string,
  limit: number,
): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = keyFn(item);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
