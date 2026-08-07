import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import {
  type PhysicalStoreId,
  physicalStoresMonthFileSchema,
} from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";
import { AddPhysicalStoreForm } from "./add-entry-form";

export const metadata: Metadata = { title: "Lojas físicas" };

const STORES: { id: PhysicalStoreId; label: string }[] = [
  { id: "recife", label: "Shopping Recife" },
  { id: "riomar-recife", label: "RioMar Recife" },
  { id: "jardins-aracaju", label: "Jardins Aracaju" },
  { id: "midway-natal", label: "Midway Natal" },
];

export default async function PhysicalStoresPage() {
  await connection();
  const month = new Date().toISOString().slice(0, 7);
  const file = await readYamlSafe(
    `physical-stores/${month}.yaml`,
    physicalStoresMonthFileSchema,
  );
  const entries = file?.entries ?? [];
  const monthTotal = entries.reduce((s, e) => s + e.revenue_brl, 0);

  return (
    <>
      <PageHeader
        eyebrow="Financeiro › Lojas físicas"
        title={`Entrada manual · ${month}`}
        description="Registro diário das vendas das 4 lojas físicas. Vai para data/state/physical-stores/{YYYY-MM}.yaml e alimenta o agregado financeiro."
        meta={
          <Badge variant="secondary" className="font-mono text-xs">
            R${" "}
            {monthTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}{" "}
            no mês
          </Badge>
        }
      />

      <Section
        title="Nova entrada"
        description="Cada submit grava uma linha YAML."
      >
        <Block>
          <AddPhysicalStoreForm stores={STORES} />
        </Block>
      </Section>

      <Section
        title={`Lançamentos de ${month}`}
        description={`${entries.length} entrada(s)`}
      >
        <Block padded={false} className="overflow-hidden">
          {entries.length === 0 ? (
            <IntegrationEmpty
              channels={["data/state/physical-stores/{month}.yaml"]}
              message="Nenhuma entrada registrada neste mês ainda."
              className="border-0 py-12"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Data</th>
                    <th className="px-4 py-2 font-medium">Loja</th>
                    <th className="px-4 py-2 font-medium text-right">
                      Receita
                    </th>
                    <th className="px-4 py-2 font-medium text-right">
                      Pedidos
                    </th>
                    <th className="px-4 py-2 font-medium">Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {entries
                    .slice()
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((e, i) => (
                      <tr
                        key={`${e.date}-${e.store}-${i}`}
                        className="border-b border-border/50"
                      >
                        <td className="px-4 py-2 font-mono text-xs">
                          {e.date}
                        </td>
                        <td className="px-4 py-2">
                          {STORES.find((s) => s.id === e.store)?.label ??
                            e.store}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-xs">
                          R${" "}
                          {e.revenue_brl.toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-xs">
                          {e.orders_count}
                        </td>
                        <td className="px-4 py-2 text-xs text-muted-foreground">
                          {e.notes ?? "—"}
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
