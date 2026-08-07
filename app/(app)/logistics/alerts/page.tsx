import type { Metadata } from "next";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { alertsFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";
import { deleteAlertAction, toggleAlertAction } from "./actions";
import { AddAlertForm } from "./add-alert-form";

export const metadata: Metadata = { title: "Alertas logísticos" };

const KIND_LABEL: Record<string, string> = {
  stock_low: "Estoque baixo",
  sku_divergence: "SKU fora do Linx",
  sales_drop: "Queda de vendas",
  roas_drop: "Queda de ROAS",
};

export default async function LogisticsAlertsPage() {
  const file = await readYamlSafe("alerts.yaml", alertsFileSchema);
  const rules = file?.rules ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Logística › Alertas"
        title="Regras de alerta"
        description="Cadastre regras simples; jobs futuros vão disparar notificações + atividade quando threshold for cruzado."
      />
      <Section title="Nova regra" className="pt-4">
        <Block>
          <AddAlertForm />
        </Block>
      </Section>

      <Section title="Regras existentes" className="pt-2">
        <Block padded={false} className="overflow-hidden">
          {rules.length === 0 ? (
            <IntegrationEmpty
              channels={["data/state/alerts.yaml"]}
              message="Nenhuma regra cadastrada."
              className="border-0 py-12"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Nome</th>
                    <th className="px-4 py-2 font-medium">Tipo</th>
                    <th className="px-4 py-2 font-medium text-right">
                      Threshold
                    </th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Último disparo</th>
                    <th className="px-4 py-2 font-medium text-right">
                      Operações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((r) => (
                    <tr key={r.id} className="border-b border-border/50">
                      <td className="px-4 py-2 font-medium">{r.name}</td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {KIND_LABEL[r.kind] ?? r.kind}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {r.threshold}
                      </td>
                      <td className="px-4 py-2">
                        <Badge
                          variant={r.enabled ? "secondary" : "outline"}
                          className="text-xs"
                        >
                          {r.enabled ? "ativa" : "pausada"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {r.last_triggered_at
                          ? new Date(r.last_triggered_at).toLocaleString(
                              "pt-BR",
                            )
                          : "—"}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <form action={toggleAlertAction.bind(null, r.id)}>
                            <SubmitButton
                              size="sm"
                              variant="ghost"
                              pendingLabel="..."
                            >
                              {r.enabled ? "Pausar" : "Ativar"}
                            </SubmitButton>
                          </form>
                          <form action={deleteAlertAction.bind(null, r.id)}>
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
