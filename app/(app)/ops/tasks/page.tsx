import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { type TaskStatus, tasksFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";
import { AddTaskForm } from "./add-task-form";

export const metadata: Metadata = { title: "Tarefas" };

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "A fazer",
  doing: "Em andamento",
  done: "Concluída",
  blocked: "Bloqueada",
};

export default async function OpsTasksPage() {
  await connection();
  const file = await readYamlSafe("tasks.yaml", tasksFileSchema);
  const tasks = file?.tasks ?? [];
  const open = tasks.filter((t) => t.status !== "done").length;

  return (
    <>
      <PageHeader
        eyebrow="Operações › Tarefas"
        title="Lista de tarefas"
        description="Tarefas internas com assignee e prazo. Persiste em data/state/tasks.yaml."
        meta={
          <Badge variant="secondary" className="text-xs">
            {open} aberta(s) de {tasks.length}
          </Badge>
        }
      />

      <Section title="Nova tarefa">
        <Block>
          <AddTaskForm />
        </Block>
      </Section>

      <Section
        title="Lista"
        description="Ordenadas por status, depois por prazo."
      >
        <Block padded={false} className="overflow-hidden">
          {tasks.length === 0 ? (
            <IntegrationEmpty
              channels={["data/state/tasks.yaml"]}
              message="Sem tarefas cadastradas."
              className="border-0 py-12"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Título</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Responsável</th>
                    <th className="px-4 py-2 font-medium">Prazo</th>
                    <th className="px-4 py-2 font-medium">Criada</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks
                    .slice()
                    .sort((a, b) => {
                      const order = {
                        todo: 0,
                        doing: 1,
                        blocked: 2,
                        done: 3,
                      } as const;
                      return order[a.status] - order[b.status];
                    })
                    .map((t) => (
                      <tr key={t.id} className="border-b border-border/50">
                        <td className="px-4 py-2">
                          <p className="font-medium">{t.title}</p>
                          {t.description ? (
                            <p className="text-xs text-muted-foreground">
                              {t.description}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-2">
                          <Badge
                            variant={
                              t.status === "done"
                                ? "secondary"
                                : t.status === "blocked"
                                  ? "destructive"
                                  : "outline"
                            }
                            className="text-xs"
                          >
                            {STATUS_LABEL[t.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-xs text-muted-foreground">
                          {t.assignee ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-xs text-muted-foreground">
                          {t.due_date ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-xs text-muted-foreground">
                          {new Date(t.created_at).toLocaleDateString("pt-BR")}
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
