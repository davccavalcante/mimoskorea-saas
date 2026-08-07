"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordActivity } from "@/lib/state/activity";
import { tasksFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

const formSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  assignee: z.string().email().optional().or(z.literal("")),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
});

export async function addTaskAction(formData: FormData): Promise<void> {
  const parsed = formSchema.parse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    assignee: formData.get("assignee") || undefined,
    due_date: formData.get("due_date") || undefined,
  });

  const now = new Date().toISOString();
  const file =
    (await readYaml("tasks.yaml", tasksFileSchema)) ??
    tasksFileSchema.parse({ tasks: [] });

  file.tasks.push({
    id: crypto.randomUUID(),
    title: parsed.title,
    description: parsed.description || undefined,
    status: "todo",
    assignee: parsed.assignee || undefined,
    due_date: parsed.due_date || undefined,
    created_at: now,
    updated_at: now,
  });

  await writeYaml("tasks.yaml", file, tasksFileSchema);
  await recordActivity({
    kind: "task.create",
    actor: parsed.assignee || undefined,
    target: parsed.title,
    detail: parsed.due_date ? `Due ${parsed.due_date}` : undefined,
  });
  revalidatePath("/ops/tasks");
  revalidatePath("/ops/kanban");
}

const statusSchema = z.enum(["todo", "doing", "blocked", "done"]);

export async function updateTaskStatusAction(
  taskId: string,
  newStatus: "todo" | "doing" | "blocked" | "done",
): Promise<void> {
  const status = statusSchema.parse(newStatus);
  const file = await readYaml("tasks.yaml", tasksFileSchema);
  if (!file) return;
  const idx = file.tasks.findIndex((t) => t.id === taskId);
  if (idx < 0) return;
  const prev = file.tasks[idx]!.status;
  file.tasks[idx] = {
    ...file.tasks[idx]!,
    status,
    updated_at: new Date().toISOString(),
  };
  await writeYaml("tasks.yaml", file, tasksFileSchema);
  await recordActivity({
    kind: "task.update",
    target: file.tasks[idx]!.title,
    detail: `${prev} → ${status}`,
  });
  revalidatePath("/ops/kanban");
  revalidatePath("/ops/tasks");
}
