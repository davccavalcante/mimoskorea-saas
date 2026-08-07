"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordActivity } from "@/lib/state/activity";
import { type AutomationRule, automationsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

const formSchema = z.object({
  name: z.string().min(1),
  trigger_type: z.enum(["stock_below", "order_received", "schedule"]),
  trigger_param_a: z.string().min(1),
  trigger_param_b: z.string().optional(),
  action_type: z.enum(["nhe_prompt", "webhook"]),
  action_value: z.string().min(1),
});

function buildTrigger(
  type: AutomationRule["trigger"]["type"],
  a: string,
  b?: string,
): AutomationRule["trigger"] {
  if (type === "stock_below")
    return {
      type: "stock_below",
      sku: a,
      threshold: Number.parseInt(b ?? "0", 10) || 0,
    };
  if (type === "order_received") return { type: "order_received", channel: a };
  return { type: "schedule", cron: a };
}

function buildAction(
  type: AutomationRule["action"]["type"],
  value: string,
): AutomationRule["action"] {
  if (type === "webhook") return { type: "webhook", url: value };
  return { type: "nhe_prompt", prompt: value };
}

export async function addAutomationAction(formData: FormData): Promise<void> {
  const parsed = formSchema.parse({
    name: formData.get("name"),
    trigger_type: formData.get("trigger_type"),
    trigger_param_a: formData.get("trigger_param_a"),
    trigger_param_b: formData.get("trigger_param_b") || undefined,
    action_type: formData.get("action_type"),
    action_value: formData.get("action_value"),
  });

  const file = (await readYaml("automations.yaml", automationsFileSchema)) ?? {
    rules: [],
  };
  const rule: AutomationRule = {
    id: crypto.randomUUID(),
    name: parsed.name,
    trigger: buildTrigger(
      parsed.trigger_type,
      parsed.trigger_param_a,
      parsed.trigger_param_b,
    ),
    action: buildAction(parsed.action_type, parsed.action_value),
    enabled: true,
    created_at: new Date().toISOString(),
  };
  file.rules.push(rule);
  await writeYaml("automations.yaml", file, automationsFileSchema);
  await recordActivity({
    kind: "system.note",
    target: "automation",
    detail: `+ ${rule.name}`,
  });
  revalidatePath("/settings/automations");
}

export async function toggleAutomationAction(id: string): Promise<void> {
  const file = await readYaml("automations.yaml", automationsFileSchema);
  if (!file) return;
  const r = file.rules.find((x) => x.id === id);
  if (!r) return;
  r.enabled = !r.enabled;
  await writeYaml("automations.yaml", file, automationsFileSchema);
  await recordActivity({
    kind: "system.note",
    target: "automation",
    detail: `${r.name}: ${r.enabled ? "on" : "off"}`,
  });
  revalidatePath("/settings/automations");
}

export async function deleteAutomationAction(id: string): Promise<void> {
  const file = await readYaml("automations.yaml", automationsFileSchema);
  if (!file) return;
  const r = file.rules.find((x) => x.id === id);
  file.rules = file.rules.filter((x) => x.id !== id);
  await writeYaml("automations.yaml", file, automationsFileSchema);
  if (r)
    await recordActivity({
      kind: "system.note",
      target: "automation",
      detail: `- ${r.name}`,
    });
  revalidatePath("/settings/automations");
}
