"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addTaskAction } from "./actions";

/**
 * Task creation form with inline validation (rhf + zod).
 */

const schema = z.object({
  title: z.string().min(1, "Título obrigatório."),
  description: z.string().optional(),
  assignee: z.string().email("E-mail inválido.").or(z.literal("")).optional(),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
    .or(z.literal(""))
    .optional(),
});

type FormValues = z.infer<typeof schema>;

export function AddTaskForm() {
  const [pending, start] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = (values: FormValues) => {
    const fd = new FormData();
    fd.set("title", values.title);
    if (values.description) fd.set("description", values.description);
    if (values.assignee) fd.set("assignee", values.assignee);
    if (values.due_date) fd.set("due_date", values.due_date);
    start(async () => {
      try {
        await addTaskAction(fd);
        toast.success("Tarefa criada.");
        reset();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao criar tarefa.",
        );
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-3 md:grid-cols-4"
    >
      <label className="flex flex-col gap-1 text-xs md:col-span-2">
        <span className="text-muted-foreground">Título</span>
        <Input
          type="text"
          placeholder="Refazer foto SKU 4321"
          {...register("title")}
        />
        {errors.title ? (
          <span className="text-[11px] text-destructive">
            {errors.title.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Responsável</span>
        <Input
          type="email"
          placeholder="alguem@mkd.com.br"
          {...register("assignee")}
        />
        {errors.assignee ? (
          <span className="text-[11px] text-destructive">
            {errors.assignee.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Prazo</span>
        <Input type="date" {...register("due_date")} />
        {errors.due_date ? (
          <span className="text-[11px] text-destructive">
            {errors.due_date.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs md:col-span-3">
        <span className="text-muted-foreground">Descrição (opcional)</span>
        <Input type="text" {...register("description")} />
      </label>
      <div className="flex items-end">
        <Button type="submit" size="sm" disabled={pending} className="w-full">
          {pending ? "Salvando..." : "Criar"}
        </Button>
      </div>
    </form>
  );
}
