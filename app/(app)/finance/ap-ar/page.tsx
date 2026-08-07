import type { Metadata } from "next";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { fmtBrl } from "@/lib/dashboard/sector-data";
import {
  type Payable,
  payablesFileSchema,
  type Receivable,
  receivablesFileSchema,
} from "@/lib/state/types";
import { readYaml } from "@/lib/state/yaml";
import {
  deletePayableAction,
  deleteReceivableAction,
  settlePayableAction,
  settleReceivableAction,
} from "./actions";
import { AddAccountForm } from "./add-account-form";

export const metadata: Metadata = { title: "AP / AR" };

const SETTLED = new Set(["paid", "received"]);

export default async function ApArPage() {
  await connection();
  const [payables, receivables] = await Promise.all([
    readYaml("finance/payables.yaml", payablesFileSchema),
    readYaml("finance/receivables.yaml", receivablesFileSchema),
  ]);
  const ap = payables?.entries ?? [];
  const ar = receivables?.entries ?? [];

  const apOpen = ap
    .filter((r) => !SETTLED.has(r.status))
    .reduce((s, r) => s + r.amount_brl, 0);
  const arOpen = ar
    .filter((r) => !SETTLED.has(r.status))
    .reduce((s, r) => s + r.amount_brl, 0);
  const balance = arOpen - apOpen;

  return (
    <>
      <PageHeader
        eyebrow="Financeiro › AP / AR"
        title="Contas a pagar e a receber"
        description="Cadastro e baixa de contas, com aging por vencimento. Persistido em data/state/finance/{payables,receivables}.yaml."
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="A pagar (em aberto)"
              valueText={fmtBrl(apOpen)}
              caption={`${ap.filter((r) => !SETTLED.has(r.status)).length} conta(s)`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="A receber (em aberto)"
              valueText={fmtBrl(arOpen)}
              caption={`${ar.filter((r) => !SETTLED.has(r.status)).length} conta(s)`}
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Saldo projetado"
              valueText={fmtBrl(balance)}
              caption="a receber − a pagar"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Total de lançamentos"
              valueText={(ap.length + ar.length).toLocaleString("pt-BR")}
              caption={`${ap.length} pagar · ${ar.length} receber`}
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Contas a pagar"
        description={summary(ap)}
        className="pt-2"
      >
        <Block className="mb-3">
          <AddAccountForm kind="payable" />
        </Block>
        <Block padded={false} className="overflow-hidden">
          {ap.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              Nenhuma conta a pagar cadastrada. Use o formulário acima.
            </p>
          ) : (
            <AgingTable rows={ap} kind="payable" />
          )}
        </Block>
      </Section>

      <Section
        title="Contas a receber"
        description={summary(ar)}
        className="pt-2"
      >
        <Block className="mb-3">
          <AddAccountForm kind="receivable" />
        </Block>
        <Block padded={false} className="overflow-hidden">
          {ar.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              Nenhuma conta a receber cadastrada. Use o formulário acima.
            </p>
          ) : (
            <AgingTable rows={ar} kind="receivable" />
          )}
        </Block>
      </Section>
    </>
  );
}

function summary(rows: (Payable | Receivable)[]): string {
  const open = rows.filter((r) => !SETTLED.has(r.status)).length;
  const overdue = rows.filter((r) => r.status === "overdue").length;
  const sum = rows.reduce((s, r) => s + r.amount_brl, 0);
  return `${rows.length} entrada(s) · ${open} em aberto · ${overdue} em atraso · total ${fmtBrl(sum)}`;
}

function AgingTable({
  rows,
  kind,
}: {
  rows: (Payable | Receivable)[];
  kind: "payable" | "receivable";
}) {
  const today = new Date().toISOString().slice(0, 10);
  const settle =
    kind === "payable" ? settlePayableAction : settleReceivableAction;
  const remove =
    kind === "payable" ? deletePayableAction : deleteReceivableAction;
  const settledStatus = kind === "payable" ? "paid" : "received";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Descrição</th>
            <th className="px-4 py-2 font-medium">Vencimento</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 text-right font-medium">Valor</th>
            <th className="px-4 py-2 font-medium">Aging</th>
            <th className="px-4 py-2 text-right font-medium">Operações</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const settled = r.status === settledStatus;
            const days = daysBetween(r.due_date, today);
            const aging = settled
              ? "liquidado"
              : days > 0
                ? `+${days}d em atraso`
                : `${-days}d para vencer`;
            const overdue = !settled && days > 0;
            return (
              <tr
                key={r.id}
                className={
                  overdue
                    ? "border-b border-border/50 bg-destructive/5"
                    : "border-b border-border/50"
                }
              >
                <td className="px-4 py-2">{r.description}</td>
                <td className="px-4 py-2 font-mono text-xs">{r.due_date}</td>
                <td className="px-4 py-2">
                  <Badge
                    variant={
                      settled
                        ? "secondary"
                        : overdue
                          ? "destructive"
                          : "outline"
                    }
                    className="text-xs"
                  >
                    {settled ? settledStatus : overdue ? "overdue" : r.status}
                  </Badge>
                </td>
                <td className="px-4 py-2 text-right num-tabular text-xs">
                  {fmtBrl(r.amount_brl)}
                </td>
                <td
                  className={`px-4 py-2 text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {aging}
                </td>
                <td className="px-4 py-2 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {!settled ? (
                      <form action={settle.bind(null, r.id)}>
                        <SubmitButton
                          size="sm"
                          variant="ghost"
                          pendingLabel="..."
                        >
                          {kind === "payable"
                            ? "Marcar pago"
                            : "Marcar recebido"}
                        </SubmitButton>
                      </form>
                    ) : null}
                    <form action={remove.bind(null, r.id)}>
                      <SubmitButton
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        pendingLabel="..."
                      >
                        Remover
                      </SubmitButton>
                    </form>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function daysBetween(a: string, b: string): number {
  const ms = Date.parse(b) - Date.parse(a);
  return Math.floor(ms / 86_400_000);
}
