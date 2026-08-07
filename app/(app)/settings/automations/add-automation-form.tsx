"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addAutomationAction } from "./actions";

/**
 * Automation creation form with inline validation (rhf + zod).
 *
 * The `addAutomationAction` Server Action receives FormData; the form fields
 * are converted into FormData on submit. Success/error toast via sonner.
 */

const schema = z.object({
  name: z.string().min(1, "Nome obrigatório."),
  trigger_type: z.enum(["stock_below", "order_received", "schedule"]),
  trigger_param_a: z.string().min(1, "Parâmetro A obrigatório."),
  trigger_param_b: z.string().optional(),
  action_type: z.enum(["nhe_prompt", "webhook"]),
  action_value: z.string().min(1, "Valor obrigatório."),
});

type FormValues = z.infer<typeof schema>;

export function AddAutomationForm() {
  const [pending, start] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { trigger_type: "stock_below", action_type: "nhe_prompt" },
  });

  const onSubmit = (values: FormValues) => {
    const fd = new FormData();
    Object.entries(values).forEach(([k, v]) => {
      if (v != null) fd.set(k, String(v));
    });
    start(async () => {
      try {
        await addAutomationAction(fd);
        toast.success("Regra criada.");
        reset({ trigger_type: "stock_below", action_type: "nhe_prompt" });
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao criar regra.",
        );
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-3 md:grid-cols-2"
    >
      <div className="md:col-span-2">
        <Label htmlFor="auto-name">Nome</Label>
        <Input
          id="auto-name"
          placeholder="Ex.: Reposição estoque baixo"
          {...register("name")}
        />
        {errors.name ? (
          <span className="text-[11px] text-destructive">
            {errors.name.message}
          </span>
        ) : null}
      </div>
      <div>
        <Label htmlFor="auto-trigger">Tipo de gatilho</Label>
        <select
          id="auto-trigger"
          className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          {...register("trigger_type")}
        >
          <option value="stock_below">Estoque abaixo de</option>
          <option value="order_received">Pedido recebido (canal)</option>
          <option value="schedule">Agendado (cron)</option>
        </select>
      </div>
      <div>
        <Label htmlFor="auto-param-a">Parâmetro A (sku/canal/cron)</Label>
        <Input
          id="auto-param-a"
          placeholder="Ex.: 12345 ou woocommerce ou 0 6 * * *"
          {...register("trigger_param_a")}
        />
        {errors.trigger_param_a ? (
          <span className="text-[11px] text-destructive">
            {errors.trigger_param_a.message}
          </span>
        ) : null}
      </div>
      <div>
        <Label htmlFor="auto-param-b">Parâmetro B (threshold, opcional)</Label>
        <Input
          id="auto-param-b"
          type="number"
          placeholder="Ex.: 5"
          {...register("trigger_param_b")}
        />
      </div>
      <div>
        <Label htmlFor="auto-action">Ação</Label>
        <select
          id="auto-action"
          className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          {...register("action_type")}
        >
          <option value="nhe_prompt">Disparar prompt NHE</option>
          <option value="webhook">Webhook HTTP POST</option>
        </select>
      </div>
      <div className="md:col-span-2">
        <Label htmlFor="auto-value">Valor (prompt ou URL)</Label>
        <Input
          id="auto-value"
          placeholder="Ex.: Reabastecer SKU 12345 OU https://hooks.example/..."
          {...register("action_value")}
        />
        {errors.action_value ? (
          <span className="text-[11px] text-destructive">
            {errors.action_value.message}
          </span>
        ) : null}
      </div>
      <div className="md:col-span-2">
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="bg-foreground text-background hover:bg-foreground/90"
        >
          {pending ? "Salvando..." : "Criar regra"}
        </Button>
      </div>
    </form>
  );
}
