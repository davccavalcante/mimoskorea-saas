"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordActivity } from "@/lib/state/activity";
import { payablesFileSchema, receivablesFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

const baseForm = z.object({
  description: z.string().min(1, "Descrição obrigatória."),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Vencimento inválido."),
  amount_brl: z.coerce.number().positive("Valor deve ser positivo."),
  notes: z.string().optional(),
});
const payableForm = baseForm.extend({ category: z.string().optional() });
const receivableForm = baseForm.extend({ source: z.string().optional() });

const PAYABLES = "finance/payables.yaml";
const RECEIVABLES = "finance/receivables.yaml";

function revalidateFinance() {
  revalidatePath("/finance/ap-ar");
  revalidatePath("/finance");
}

export async function addPayableAction(formData: FormData): Promise<void> {
  const p = payableForm.parse({
    description: formData.get("description"),
    due_date: formData.get("due_date"),
    amount_brl: formData.get("amount_brl"),
    category: formData.get("category") || undefined,
    notes: formData.get("notes") || undefined,
  });
  const file =
    (await readYaml(PAYABLES, payablesFileSchema)) ??
    payablesFileSchema.parse({ entries: [] });
  file.entries.push({
    id: crypto.randomUUID(),
    description: p.description,
    due_date: p.due_date,
    amount_brl: p.amount_brl,
    status: "open",
    ...(p.category ? { category: p.category } : {}),
    ...(p.notes ? { notes: p.notes } : {}),
    created_at: new Date().toISOString(),
  });
  await writeYaml(PAYABLES, file, payablesFileSchema);
  await recordActivity({
    kind: "finance.entry",
    target: "payable",
    detail: `A pagar: ${p.description} R$${p.amount_brl.toFixed(2)}`,
  });
  revalidateFinance();
}

export async function addReceivableAction(formData: FormData): Promise<void> {
  const r = receivableForm.parse({
    description: formData.get("description"),
    due_date: formData.get("due_date"),
    amount_brl: formData.get("amount_brl"),
    source: formData.get("source") || undefined,
    notes: formData.get("notes") || undefined,
  });
  const file =
    (await readYaml(RECEIVABLES, receivablesFileSchema)) ??
    receivablesFileSchema.parse({ entries: [] });
  file.entries.push({
    id: crypto.randomUUID(),
    description: r.description,
    due_date: r.due_date,
    amount_brl: r.amount_brl,
    status: "open",
    ...(r.source ? { source: r.source } : {}),
    ...(r.notes ? { notes: r.notes } : {}),
    created_at: new Date().toISOString(),
  });
  await writeYaml(RECEIVABLES, file, receivablesFileSchema);
  await recordActivity({
    kind: "finance.entry",
    target: "receivable",
    detail: `A receber: ${r.description} R$${r.amount_brl.toFixed(2)}`,
  });
  revalidateFinance();
}

export async function settlePayableAction(id: string): Promise<void> {
  const file = await readYaml(PAYABLES, payablesFileSchema);
  if (!file) return;
  const entry = file.entries.find((e) => e.id === id);
  if (!entry) return;
  entry.status = "paid";
  await writeYaml(PAYABLES, file, payablesFileSchema);
  await recordActivity({
    kind: "finance.entry",
    target: "payable",
    detail: `Baixa (pago): ${entry.description}`,
  });
  revalidateFinance();
}

export async function settleReceivableAction(id: string): Promise<void> {
  const file = await readYaml(RECEIVABLES, receivablesFileSchema);
  if (!file) return;
  const entry = file.entries.find((e) => e.id === id);
  if (!entry) return;
  entry.status = "received";
  await writeYaml(RECEIVABLES, file, receivablesFileSchema);
  await recordActivity({
    kind: "finance.entry",
    target: "receivable",
    detail: `Baixa (recebido): ${entry.description}`,
  });
  revalidateFinance();
}

export async function deletePayableAction(id: string): Promise<void> {
  const file = await readYaml(PAYABLES, payablesFileSchema);
  if (!file) return;
  file.entries = file.entries.filter((e) => e.id !== id);
  await writeYaml(PAYABLES, file, payablesFileSchema);
  revalidateFinance();
}

export async function deleteReceivableAction(id: string): Promise<void> {
  const file = await readYaml(RECEIVABLES, receivablesFileSchema);
  if (!file) return;
  file.entries = file.entries.filter((e) => e.id !== id);
  await writeYaml(RECEIVABLES, file, receivablesFileSchema);
  revalidateFinance();
}
