import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { tasksFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";
import { KanbanBoard } from "./kanban-board";

export const metadata: Metadata = { title: "Kanban" };

export default async function OpsKanbanPage() {
  await connection();
  const file = await readYamlSafe("tasks.yaml", tasksFileSchema);
  const tasks = file?.tasks ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Operações › Kanban"
        title="Quadro de tarefas"
        description="Arraste cards entre colunas para mudar status. Mesma fonte de /ops/tasks."
      />
      <Section className="pt-4">
        <KanbanBoard initialTasks={tasks} />
      </Section>
    </>
  );
}
