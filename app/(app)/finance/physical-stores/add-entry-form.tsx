"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PhysicalStoreId } from "@/lib/state/types";
import { addPhysicalStoreEntry } from "./actions";

/**
 * Manual physical-store sale entry form with inline validation (rhf + zod).
 */

const STORE_IDS = [
  "recife",
  "riomar-recife",
  "jardins-aracaju",
  "midway-natal",
] as const;

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD)."),
  store: z.enum(STORE_IDS),
  revenue_brl: z.number().nonnegative("Receita inválida."),
  orders_count: z.number().int().nonnegative("Pedidos inválidos."),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function AddPhysicalStoreForm({
  stores,
}: {
  stores: { id: PhysicalStoreId; label: string }[];
}) {
  const [pending, start] = useTransition();
  const today = new Date().toISOString().slice(0, 10);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: today, store: stores[0]?.id ?? "recife" },
  });

  const onSubmit = (values: FormValues) => {
    const fd = new FormData();
    fd.set("date", values.date);
    fd.set("store", values.store);
    fd.set("revenue_brl", String(values.revenue_brl));
    fd.set("orders_count", String(values.orders_count));
    if (values.notes) fd.set("notes", values.notes);
    start(async () => {
      try {
        await addPhysicalStoreEntry(fd);
        toast.success("Lançamento registrado.");
        reset({ date: today, store: stores[0]?.id ?? "recife" });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao registrar.");
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-3 md:grid-cols-5"
    >
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Data</span>
        <Input type="date" {...register("date")} />
        {errors.date ? (
          <span className="text-[11px] text-destructive">
            {errors.date.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Loja</span>
        <select
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          {...register("store")}
        >
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Receita (R$)</span>
        <Input
          type="number"
          min="0"
          step="0.01"
          {...register("revenue_brl", { valueAsNumber: true })}
        />
        {errors.revenue_brl ? (
          <span className="text-[11px] text-destructive">
            {errors.revenue_brl.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Pedidos</span>
        <Input
          type="number"
          min="0"
          step="1"
          {...register("orders_count", { valueAsNumber: true })}
        />
        {errors.orders_count ? (
          <span className="text-[11px] text-destructive">
            {errors.orders_count.message}
          </span>
        ) : null}
      </label>
      <div className="flex items-end">
        <Button type="submit" size="sm" disabled={pending} className="w-full">
          {pending ? "Salvando..." : "Adicionar"}
        </Button>
      </div>
      <label className="flex flex-col gap-1 text-xs md:col-span-5">
        <span className="text-muted-foreground">Observação (opcional)</span>
        <Input
          type="text"
          placeholder="campanha do dia, devoluções, etc."
          {...register("notes")}
        />
      </label>
    </form>
  );
}
