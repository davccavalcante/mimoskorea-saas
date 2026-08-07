import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { aggregateFinance } from "@/lib/finance/aggregate";

export const metadata: Metadata = { title: "Fluxo de caixa" };

export default async function CashflowPage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const fin = await aggregateFinance({ since });

  // Groups by day for the simple "waterfall" (horizontal bars).
  const byDay = new Map<string, number>();
  for (const e of fin.entries) {
    const day = e.date.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + e.net_brl);
  }
  const days = Array.from(byDay.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const max = Math.max(1, ...days.map(([, v]) => v));

  // Simple linear projection: daily average x days in the month.
  const dailyAvg = fin.totals.net_brl / 30;
  const today = new Date();
  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0,
  ).getDate();
  const remainingDays = daysInMonth - today.getDate();
  const projection = fin.totals.net_brl + dailyAvg * remainingDays;

  return (
    <>
      <PageHeader
        eyebrow="Financeiro › Fluxo de caixa"
        title="Fluxo de caixa (30d)"
        description="Receita líquida diária consolidada cross-canal + projeção simples para o fim do mês."
        meta={
          <Badge variant="secondary" className="font-mono text-xs">
            R${" "}
            {dailyAvg.toLocaleString("pt-BR", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
            /dia
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Receita líquida 30d
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {fmtMoney(fin.totals.net_brl)}
            </p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Média diária
            </p>
            <p className="mt-1 text-2xl font-semibold">{fmtMoney(dailyAvg)}</p>
          </Block>
          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Projeção fim do mês
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {fmtMoney(projection)}
            </p>
            <p className="text-xs text-muted-foreground">
              extrapolação linear da média atual
            </p>
          </Block>
        </div>
      </Section>

      <Section
        title="Líquido por dia"
        description="Barras horizontais: escala relativa ao maior dia."
      >
        <Block>
          {days.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Sem entradas nos últimos 30 dias.
            </p>
          ) : (
            <ul className="space-y-2">
              {days.map(([day, value]) => (
                <li key={day} className="flex items-center gap-3 text-sm">
                  <span className="w-24 font-mono text-xs text-muted-foreground">
                    {day.slice(5)}
                  </span>
                  <div className="relative h-5 flex-1 overflow-hidden rounded bg-muted/30">
                    <div
                      className="absolute inset-y-0 left-0 bg-primary/80"
                      style={{ width: `${(value / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-32 text-right font-mono text-xs">
                    {fmtMoney(value)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </Section>
    </>
  );
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
