import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { aggregateFinance } from "@/lib/finance/aggregate";

export const metadata: Metadata = { title: "Análise preditiva" };

const SCENARIOS = [
  { label: "Pessimista", factor: 0.8 },
  { label: "Base", factor: 1.0 },
  { label: "Otimista", factor: 1.25 },
];

export default async function PredictivePage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const fin = await aggregateFinance({ since });
  const dailyAvg = fin.totals.net_brl / 30;

  return (
    <>
      <PageHeader
        eyebrow="Análise › Preditiva"
        title="Cenários what-if"
        description="Projeção de receita líquida para 30/60/90 dias com 3 cenários (pessimista/base/otimista). Base = média atual × dias."
      />

      <Section className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Cenário</th>
                  <th className="px-4 py-2 font-medium text-right">Fator</th>
                  <th className="px-4 py-2 font-medium text-right">30 dias</th>
                  <th className="px-4 py-2 font-medium text-right">60 dias</th>
                  <th className="px-4 py-2 font-medium text-right">90 dias</th>
                </tr>
              </thead>
              <tbody>
                {SCENARIOS.map((s) => (
                  <tr key={s.label} className="border-b border-border/50">
                    <td className="px-4 py-2">
                      <Badge
                        variant={s.factor === 1.0 ? "secondary" : "outline"}
                        className="text-xs"
                      >
                        {s.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {s.factor.toFixed(2)}×
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {fmtMoney(dailyAvg * 30 * s.factor)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {fmtMoney(dailyAvg * 60 * s.factor)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {fmtMoney(dailyAvg * 90 * s.factor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
            Modelo linear sem sazonalidade, calculado sobre a média diária real
            dos últimos 30 dias.
          </p>
        </Block>
      </Section>
    </>
  );
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
