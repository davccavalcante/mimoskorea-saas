"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordActivity } from "@/lib/state/activity";
import { type AlertRule, alertsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

const formSchema = z.object({
  name: z.string().min(1),
  kind: z.enum(["stock_low", "sku_divergence", "sales_drop", "roas_drop"]),
  threshold: z.coerce.number(),
});

export async function addAlertAction(formData: FormData): Promise<void> {
  const parsed = formSchema.parse({
    name: formData.get("name"),
    kind: formData.get("kind"),
    threshold: formData.get("threshold"),
  });
  const file = (await readYaml("alerts.yaml", alertsFileSchema)) ?? {
    rules: [],
  };
  const rule: AlertRule = {
    id: crypto.randomUUID(),
    name: parsed.name,
    kind: parsed.kind,
    threshold: parsed.threshold,
    enabled: true,
    created_at: new Date().toISOString(),
  };
  file.rules.push(rule);
  await writeYaml("alerts.yaml", file, alertsFileSchema);
  await recordActivity({
    kind: "system.note",
    target: "alert",
    detail: `+ ${rule.name}`,
  });
  revalidatePath("/logistics/alerts");
}

export async function toggleAlertAction(id: string): Promise<void> {
  const file = await readYaml("alerts.yaml", alertsFileSchema);
  if (!file) return;
  const r = file.rules.find((x) => x.id === id);
  if (!r) return;
  r.enabled = !r.enabled;
  await writeYaml("alerts.yaml", file, alertsFileSchema);
  revalidatePath("/logistics/alerts");
}

export async function deleteAlertAction(id: string): Promise<void> {
  const file = await readYaml("alerts.yaml", alertsFileSchema);
  if (!file) return;
  file.rules = file.rules.filter((x) => x.id !== id);
  await writeYaml("alerts.yaml", file, alertsFileSchema);
  revalidatePath("/logistics/alerts");
}
