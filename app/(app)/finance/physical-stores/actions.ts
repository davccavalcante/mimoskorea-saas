"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordActivity } from "@/lib/state/activity";
import {
  physicalStoreEntrySchema,
  physicalStoresMonthFileSchema,
} from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

const formSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  store: physicalStoreEntrySchema.shape.store,
  revenue_brl: z.coerce.number().nonnegative(),
  orders_count: z.coerce.number().int().nonnegative(),
  notes: z.string().optional(),
});

export async function addPhysicalStoreEntry(formData: FormData): Promise<void> {
  const parsed = formSchema.parse({
    date: formData.get("date"),
    store: formData.get("store"),
    revenue_brl: formData.get("revenue_brl"),
    orders_count: formData.get("orders_count"),
    notes: formData.get("notes") || undefined,
  });

  const month = parsed.date.slice(0, 7);
  const path = `physical-stores/${month}.yaml`;
  const current =
    (await readYaml(path, physicalStoresMonthFileSchema)) ??
    physicalStoresMonthFileSchema.parse({ month, entries: [] });

  current.entries.push({
    ...parsed,
    entered_at: new Date().toISOString(),
  });

  await writeYaml(path, current, physicalStoresMonthFileSchema);
  await recordActivity({
    kind: "finance.entry",
    target: parsed.store,
    detail: `${parsed.date}: R$${parsed.revenue_brl.toFixed(2)} em ${parsed.orders_count} pedidos`,
  });
  revalidatePath("/finance/physical-stores");
  revalidatePath("/finance");
  revalidatePath("/finance/cashflow");
}
