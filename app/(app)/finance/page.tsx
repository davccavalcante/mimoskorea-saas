import {
  ChartBar,
  CurrencyCircleDollar,
  Receipt,
  Warehouse,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { aggregateFinance } from "@/lib/finance/aggregate";

export const metadata: Metadata = { title: "Financeiro" };

export default async function FinancePage() {
  await connection();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const fin = await aggregateFinance({ since });
  const okChannels = fin.channels.filter((c) => c.ok).length;

  return (
    <>
      <PageHeader
        eyebrow="Cash & profit"
        title="Financeiro"
        description="Vendas online (Woo + ML) + lojas físicas (entrada manual) últimos 30 dias."
        meta={
          <Badge variant="outline">
            {okChannels}/{fin.channels.length} fontes ativas
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Kpi
            icon={
              <CurrencyCircleDollar
                className="size-5 text-muted-foreground"
                aria-hidden
              />
            }
            label="Receita bruta (30d)"
            value={fmtMoney(fin.totals.gross_brl)}
            note={`${fin.entries.length} lançamentos`}
          />
          <Kpi
            label="Taxas/comissões"
            value={fmtMoney(fin.totals.fee_brl)}
            note="estimadas via tabela"
          />
          <Kpi
            label="Receita líquida"
            value={fmtMoney(fin.totals.net_brl)}
            note={`${pctFee(fin.totals)}% de fees`}
          />
          <Kpi
            label="Lojas físicas"
            value={fmtMoney(physicalTotal(fin))}
            note="entradas YAML"
          />
        </div>
      </Section>

      <Section title="Atalhos" description="Sub-páginas do módulo financeiro.">
        <div className="grid gap-3 md:grid-cols-3">
          <ShortcutCard
            href="/finance/cashflow"
            icon={<ChartBar className="size-4" aria-hidden />}
            label="Fluxo de caixa"
            note="entradas + saídas + projeção"
          />
          <ShortcutCard
            href="/finance/ap-ar"
            icon={<Receipt className="size-4" aria-hidden />}
            label="Contas (AP/AR)"
            note="pagar e receber, com aging"
          />
          <ShortcutCard
            href="/finance/profitability"
            icon={<ChartBar className="size-4" aria-hidden />}
            label="Lucratividade"
            note="margem por canal"
          />
          <ShortcutCard
            href="/finance/commissions"
            icon={<CurrencyCircleDollar className="size-4" aria-hidden />}
            label="Comissões"
            note="rate cards por canal"
          />
          <ShortcutCard
            href="/finance/taxes"
            icon={<Receipt className="size-4" aria-hidden />}
            label="Impostos"
            note="Simples Nacional Anexo I"
          />
          <ShortcutCard
            href="/finance/physical-stores"
            icon={<Warehouse className="size-4" aria-hidden />}
            label="Lojas físicas"
            note="entrada manual diária"
          />
        </div>
      </Section>
    </>
  );
}

function Kpi({
  icon,
  label,
  value,
  note,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <Block>
      <div className="flex items-start gap-3">
        {icon}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
      </div>
    </Block>
  );
}

function ShortcutCard({
  href,
  icon,
  label,
  note,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  note: string;
}) {
  return (
    <Block>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          {icon}
          {label}
        </div>
        <Button asChild size="sm" variant="ghost" className="px-2">
          <Link href={href}>→</Link>
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </Block>
  );
}

function pctFee(t: { gross_brl: number; fee_brl: number }): string {
  if (t.gross_brl === 0) return "0.0";
  return ((t.fee_brl / t.gross_brl) * 100).toFixed(1);
}

function physicalTotal(fin: {
  entries: { channel: string; gross_brl: number }[];
}): number {
  return fin.entries
    .filter((e) => e.channel.startsWith("loja:"))
    .reduce((s, e) => s + e.gross_brl, 0);
}

function fmtMoney(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
