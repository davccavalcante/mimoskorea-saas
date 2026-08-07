"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginAction } from "./actions";

/**
 * Login client form with inline validation (rhf + zod).
 *
 * Server errors (allowlist, Supabase) still arrive via the `?error=` query.
 * Client validation (malformed e-mail, empty password) happens before submit.
 */

const schema = z.object({
  email: z.string().email("E-mail inválido."),
  password: z.string().min(1, "Senha obrigatória."),
});

type FormValues = z.infer<typeof schema>;

export function LoginForm({
  next,
  serverError,
}: {
  next?: string | undefined;
  serverError?: string | undefined;
}) {
  const [pending, start] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = (values: FormValues) => {
    const fd = new FormData();
    fd.set("email", values.email);
    fd.set("password", values.password);
    if (next) fd.set("next", next);
    start(() => loginAction(fd));
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="mt-6 flex flex-col gap-3"
    >
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">E-mail</span>
        <Input type="email" autoComplete="email" {...register("email")} />
        {errors.email ? (
          <span className="text-[11px] text-destructive">
            {errors.email.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="text-muted-foreground">Senha</span>
        <Input
          type="password"
          autoComplete="current-password"
          {...register("password")}
        />
        {errors.password ? (
          <span className="text-[11px] text-destructive">
            {errors.password.message}
          </span>
        ) : null}
      </label>
      {serverError ? (
        <p className="text-xs text-destructive">
          {decodeURIComponent(serverError)}
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </Button>
    </form>
  );
}
