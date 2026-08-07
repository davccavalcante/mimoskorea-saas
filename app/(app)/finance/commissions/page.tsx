import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import {
  COMMISSION_TABLE,
  estimateChannelFee,
} from "@/lib/finance/commissions";

export const metadata: Metadata = { title: "Comissões" };

const SAMPLE_TICKETS = [50, 150, 500, 1500];

export default function CommissionsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Financeiro › Comissões"
        title="Tabela de fees por canal"
        description="Rate cards públicos vigentes (atualizado 2026-04-30). Reavaliar trimestralmente."
      />

      <Section className="pt-4">
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Canal</th>
                  <th className="px-4 py-2 font-medium text-right">
                    % variável
                  </th>
                  <th className="px-4 py-2 font-medium text-right">Fixo</th>
                  <th className="px-4 py-2 font-medium">Notas</th>
                </tr>
              </thead>
              <tbody>
                {COMMISSION_TABLE.map((c) => (
                  <tr key={c.channel} className="border-b border-border/50">
                    <td className="px-4 py-2 font-medium">{c.label}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {c.rate_pct}%
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      R${" "}
                      {c.fixed_brl.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">
                      {c.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      </Section>

      <Section
        title="Simulador"
        description="Fees estimados sobre tickets de exemplo."
      >
        <Block padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Canal</th>
                  {SAMPLE_TICKETS.map((t) => (
                    <th key={t} className="px-4 py-2 font-medium text-right">
                      Ticket R$ {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMMISSION_TABLE.map((c) => (
                  <tr key={c.channel} className="border-b border-border/50">
                    <td className="px-4 py-2 font-medium">{c.label}</td>
                    {SAMPLE_TICKETS.map((t) => {
                      const fee = estimateChannelFee(c.channel, t);
                      const pct = (fee / t) * 100;
                      return (
                        <td key={t} className="px-4 py-2 text-right">
                          <div className="font-mono text-xs">
                            R${" "}
                            {fee.toLocaleString("pt-BR", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </div>
                          <Badge
                            variant="outline"
                            className="mt-1 font-mono text-[10px]"
                          >
                            {pct.toFixed(1)}%
                          </Badge>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      </Section>
    </>
  );
}
