"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPayableAction, addReceivableAction } from "./actions";

/**
 * Form to register a payable or receivable account, inline validation
 * (rhf + zod). Persists in data/state/finance/*.yaml.
 */

const schema = z.object({
  description: z.string().min(1, "Descrição obrigatória."),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Vencimento inválido."),
  amount_brl: z.number().positive("Valor deve ser positivo."),
  tag: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function AddAccountForm({ kind }: { kind: "payable" | "receivable" }) {
  const [pending, start] = useTransition();
  const today = new Date().toISOString().slice(0, 10);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { due_date: today },
  });

  const tagLabel =
    kind === "payable" ? "Categoria (opcional)" : "Origem (opcional)";
  const tagField = kind === "payable" ? "category" : "source";

  const onSubmit = (values: FormValues) => {
    const fd = new FormData();
    fd.set("description", values.description);
    fd.set("due_date", values.due_date);
    fd.set("amount_brl", String(values.amount_brl));
    if (values.tag) fd.set(tagField, values.tag);
    if (values.notes) fd.set("notes", values.notes);
    start(async () => {
      try {
        if (kind === "payable") await addPayableAction(fd);
        else await addReceivableAction(fd);
        toast.success(
          kind === "payable"
            ? "Conta a pagar cadastrada."
            : "Conta a receber cadastrada.",
        );
        reset({ due_date: today });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao cadastrar.");
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-3 md:grid-cols-6"
    >
      <label className="flex flex-col gap-1 text-xs md:col-span-2">
        <span className="text-muted-foreground">Descrição</span>
        <Input
          type="text"
          placeholder="fornecedor, boleto, comissão..."
          {...register("description")}
        />
        {errors.description ? (
          <span className="text-[11px] text-destructive">
            {errors.description.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Vencimento</span>
        <Input type="date" {...register("due_date")} />
        {errors.due_date ? (
          <span className="text-[11px] text-destructive">
            {errors.due_date.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Valor (R$)</span>
        <Input
          type="number"
          min="0"
          step="0.01"
          {...register("amount_brl", { valueAsNumber: true })}
        />
        {errors.amount_brl ? (
          <span className="text-[11px] text-destructive">
            {errors.amount_brl.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">{tagLabel}</span>
        <Input type="text" {...register("tag")} />
      </label>
      <div className="flex items-end">
        <Button type="submit" size="sm" disabled={pending} className="w-full">
          {pending ? "Salvando..." : "Adicionar"}
        </Button>
      </div>
      <label className="flex flex-col gap-1 text-xs md:col-span-6">
        <span className="text-muted-foreground">Observação (opcional)</span>
        <Input type="text" {...register("notes")} />
      </label>
    </form>
  );
}
