"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addAlertAction } from "./actions";

/**
 * Alert rule creation form with inline validation (rhf + zod).
 */

const KIND_LABEL: Record<string, string> = {
  stock_low: "Estoque baixo",
  sku_divergence: "SKU fora do Linx",
  sales_drop: "Queda de vendas",
  roas_drop: "Queda de ROAS",
};

const schema = z.object({
  name: z.string().min(1, "Nome obrigatório."),
  kind: z.enum(["stock_low", "sku_divergence", "sales_drop", "roas_drop"]),
  threshold: z
    .number({ message: "Threshold inválido." })
    .refine((n) => !Number.isNaN(n), "Threshold inválido."),
});

type FormValues = z.infer<typeof schema>;

export function AddAlertForm() {
  const [pending, start] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { kind: "stock_low" },
  });

  const onSubmit = (values: FormValues) => {
    const fd = new FormData();
    fd.set("name", values.name);
    fd.set("kind", values.kind);
    fd.set("threshold", String(values.threshold));
    start(async () => {
      try {
        await addAlertAction(fd);
        toast.success("Regra adicionada.");
        reset({ kind: "stock_low", name: "", threshold: 0 });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao adicionar.");
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-3 md:grid-cols-3"
    >
      <div>
        <Label htmlFor="alert-name">Nome</Label>
        <Input
          id="alert-name"
          placeholder="Ex.: Estoque crítico ML"
          {...register("name")}
        />
        {errors.name ? (
          <span className="text-[11px] text-destructive">
            {errors.name.message}
          </span>
        ) : null}
      </div>
      <div>
        <Label htmlFor="alert-kind">Tipo</Label>
        <select
          id="alert-kind"
          className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          {...register("kind")}
        >
          {Object.entries(KIND_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="alert-threshold">Threshold</Label>
        <Input
          id="alert-threshold"
          type="number"
          step="any"
          placeholder="Ex.: 5 (unidades) ou 0.3 (30% drop)"
          {...register("threshold", { valueAsNumber: true })}
        />
        {errors.threshold ? (
          <span className="text-[11px] text-destructive">
            {errors.threshold.message}
          </span>
        ) : null}
      </div>
      <div className="md:col-span-3">
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="bg-foreground text-background hover:bg-foreground/90"
        >
          {pending ? "Salvando..." : "Adicionar"}
        </Button>
      </div>
    </form>
  );
}
