import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { aggregateFinance } from "@/lib/finance/aggregate";

export const metadata: Metadata = { title: "Lucratividade" };

export default async function ProfitabilityPage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const fin = await aggregateFinance({ since });

  const channels = Object.entries(fin.totals.by_channel).sort(
    ([, a], [, b]) => b.gross - a.gross,
  );

  return (
    <>
      <PageHeader
        eyebrow="Financeiro › Lucratividade"
        title="Margem por canal (30d)"
        description="Baseada em receita bruta e fees estimados. Custo de produto (COGS) não disponível: a chave Linx Lite atual não expõe custo."
      />

      <Section className="pt-4">
        {channels.length === 0 ? (
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={[
                "WooCommerce",
                "Mercado Livre",
                "Lojas físicas (YAML)",
              ]}
              message="Sem vendas nos últimos 30 dias para calcular lucratividade."
              className="border-0 py-16"
            />
          </Block>
        ) : (
          <Block padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 font-medium text-right">
                      Pedidos
                    </th>
                    <th className="px-4 py-2 font-medium text-right">
                      Receita bruta
                    </th>
                    <th className="px-4 py-2 font-medium text-right">
                      Receita líquida
                    </th>
                    <th className="px-4 py-2 font-medium text-right">
                      Margem operacional
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {channels.map(([channel, t]) => {
                    const margin = t.gross > 0 ? (t.net / t.gross) * 100 : 0;
                    return (
                      <tr key={channel} className="border-b border-border/50">
                        <td className="px-4 py-2 font-medium">{channel}</td>
                        <td className="px-4 py-2 text-right font-mono text-xs">
                          {t.orders}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-xs">
                          {fmtMoney(t.gross)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-xs">
                          {fmtMoney(t.net)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <Badge
                            variant={
                              margin >= 80
                                ? "secondary"
                                : margin >= 60
                                  ? "outline"
                                  : "destructive"
                            }
                          >
                            {margin.toFixed(1)}%
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
              Margem operacional = (Receita bruta − Fees estimados) / Receita
              bruta. Não inclui COGS porque o ERP atual não expõe custo de
              produto.
            </p>
          </Block>
        )}
      </Section>
    </>
  );
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
