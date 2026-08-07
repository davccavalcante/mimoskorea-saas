import type { Metadata } from "next";
import { Suspense } from "react";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { automationsFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";
import { deleteAutomationAction, toggleAutomationAction } from "./actions";
import { AddAutomationForm } from "./add-automation-form";

export const metadata: Metadata = { title: "Automações" };

export default function SettingsAutomationsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Configurações › Automações"
        title="Regras gatilho → ação"
        description="Cada regra dispara uma ação NHE ou webhook quando o gatilho ocorre."
      />
      <Section title="Nova regra" className="pt-4">
        <Block>
          <AddAutomationForm />
        </Block>
      </Section>

      <Section title="Regras existentes" className="pt-2">
        <Block padded={false} className="overflow-hidden">
          <Suspense
            fallback={
              <div className="p-6 text-sm text-muted-foreground">
                Carregando...
              </div>
            }
          >
            <AutomationsTable />
          </Suspense>
        </Block>
      </Section>
    </>
  );
}

async function AutomationsTable() {
  const file = await readYamlSafe("automations.yaml", automationsFileSchema);
  const rules = file?.rules ?? [];
  if (rules.length === 0) {
    return (
      <IntegrationEmpty
        channels={["data/state/automations.yaml"]}
        message="Nenhuma automação cadastrada."
        className="border-0 py-16"
      />
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Nome</th>
            <th className="px-4 py-2 font-medium">Gatilho</th>
            <th className="px-4 py-2 font-medium">Ação</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium text-right">Operações</th>
          </tr>
        </thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.id} className="border-b border-border/50">
              <td className="px-4 py-2">{r.name}</td>
              <td className="px-4 py-2 text-xs text-muted-foreground">
                {r.trigger.type}
              </td>
              <td className="px-4 py-2 text-xs text-muted-foreground">
                {r.action.type}
              </td>
              <td className="px-4 py-2">
                <Badge
                  variant={r.enabled ? "secondary" : "outline"}
                  className="text-xs"
                >
                  {r.enabled ? "ativa" : "pausada"}
                </Badge>
              </td>
              <td className="px-4 py-2 text-right">
                <div className="flex items-center justify-end gap-2">
                  <form action={toggleAutomationAction.bind(null, r.id)}>
                    <SubmitButton size="sm" variant="ghost" pendingLabel="...">
                      {r.enabled ? "Pausar" : "Ativar"}
                    </SubmitButton>
                  </form>
                  <form action={deleteAutomationAction.bind(null, r.id)}>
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
  );
}
