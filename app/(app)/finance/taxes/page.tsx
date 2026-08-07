import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { aggregateFinance } from "@/lib/finance/aggregate";
import { SIMPLES_ANNEX_I, simulateSimplesAnnexI } from "@/lib/finance/taxes";

export const metadata: Metadata = { title: "Impostos" };

export default async function TaxesPage() {
  await connection();
  // 12m revenue: approximated as 12x the 30d revenue (no real data yet).
  const since30d = new Date(Date.now() - 30 * 86_400_000);
  const fin30d = await aggregateFinance({ since: since30d });
  const receitaPeriodo = fin30d.totals.gross_brl;
  const receita12mEstimada = receitaPeriodo * 12;

  const sim = simulateSimplesAnnexI({
    gross_revenue_12m_brl: receita12mEstimada,
    period_revenue_brl: receitaPeriodo,
  });

  return (
    <>
      <PageHeader
        eyebrow="Financeiro › Impostos"
        title="Simples Nacional · Anexo I (Comércio)"
        description="Simulação aproximada baseada na receita dos últimos 30 dias extrapolada × 12. Para uso definitivo, consultar contador."
        meta={
          <Badge variant="secondary" className="font-mono text-xs">
            Faixa {sim.bracket.tier}
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Receita bruta 30d
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {fmtMoney(receitaPeriodo)}
            </p>
            <p className="text-xs text-muted-foreground">cross-canal</p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              12m estimada
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {fmtMoney(receita12mEstimada)}
            </p>
            <p className="text-xs text-muted-foreground">30d × 12 (proxy)</p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Alíquota efetiva
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {sim.effective_rate_pct.toFixed(2)}%
            </p>
            <p className="text-xs text-muted-foreground">
              imposto 30d ≈ {fmtMoney(sim.period_tax_brl)}
            </p>
          </Block>
        </div>
      </Section>

      <Section title="Tabela Anexo I" description="Faixas vigentes 2026.">
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Faixa</th>
                  <th className="px-4 py-2 font-medium text-right">
                    Receita 12m máx.
                  </th>
                  <th className="px-4 py-2 font-medium text-right">
                    Alíquota nominal
                  </th>
                  <th className="px-4 py-2 font-medium text-right">
                    Parcela a deduzir
                  </th>
                </tr>
              </thead>
              <tbody>
                {SIMPLES_ANNEX_I.map((b) => (
                  <tr
                    key={b.tier}
                    className={
                      b.tier === sim.bracket.tier
                        ? "border-b border-border/50 bg-primary/5"
                        : "border-b border-border/50"
                    }
                  >
                    <td className="px-4 py-2 font-mono text-xs">{b.tier}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {fmtMoney(b.max_revenue_brl)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {b.rate_pct.toFixed(2)}%
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {fmtMoney(b.deduction_brl)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
            Limitações: ignora fator R, ICMS-ST, ISS por município e split de
            tributos. Use somente como orientação preliminar.
          </p>
        </Block>
      </Section>
    </>
  );
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
