import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Block } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALL_SECTORS, SECTOR_LABELS } from "@/lib/auth/sectors";
import { signupAction } from "./actions";

export const metadata: Metadata = { title: "Solicitar acesso" };

interface SignupPageProps {
  searchParams: Promise<{ sent?: string; approved?: string; error?: string }>;
}

/**
 * Restricted access. `*@mimoskorea.com.br` e-mails are accepted
 * automatically; everyone else must present the invite code
 * (`MKD_INVITE_HASH`) received from the admin.
 */
export default function SignupPage({ searchParams }: SignupPageProps) {
  return (
    <Suspense fallback={<SignupShell />}>
      <SignupForm searchParams={searchParams} />
    </Suspense>
  );
}

async function SignupForm({ searchParams }: SignupPageProps) {
  const sp = await searchParams;
  return (
    <Block>
      <h1 className="text-xl font-semibold">Solicitar acesso</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        SaaS interno MKD. E-mails do domínio mimoskorea.com.br entram direto; os
        demais precisam de um código de convite.
      </p>

      {sp.sent ? (
        <p className="mt-4 rounded-md border border-border bg-muted/30 p-3 text-sm">
          {sp.approved
            ? "Acesso liberado pelo código de convite, já no setor correspondente. Confirme seu e-mail para entrar."
            : "Solicitação registrada. Ela fica pendente até o administrador aprovar e confirmar seu setor. Você recebe o e-mail de confirmação da conta."}
        </p>
      ) : (
        <form action={signupAction} className="mt-6 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">E-mail</span>
            <Input type="email" name="email" required autoComplete="email" />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Senha (mín. 8 chars)</span>
            <Input
              type="password"
              name="password"
              minLength={8}
              required
              autoComplete="new-password"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Setor</span>
            <select
              name="sector"
              required
              defaultValue=""
              aria-label="Setor de atuação"
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="" disabled>
                Selecione seu setor
              </option>
              {ALL_SECTORS.map((s) => (
                <option key={s} value={s}>
                  {SECTOR_LABELS[s]}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-muted-foreground">
              O administrador confirma ou ajusta seu setor na aprovação.
            </span>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">
              Invite code (apenas se e-mail externo)
            </span>
            <Input type="text" name="invite_code" placeholder="opcional" />
            <span className="text-[11px] text-muted-foreground">
              Um código de convite de setor define automaticamente o seu setor.
            </span>
          </label>
          {sp.error ? (
            <p className="text-xs text-destructive">
              {decodeURIComponent(sp.error)}
            </p>
          ) : null}
          <Button type="submit" size="sm">
            Cadastrar
          </Button>
        </form>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/login" className="text-foreground hover:underline">
          Entrar
        </Link>
      </p>
    </Block>
  );
}

function SignupShell() {
  return (
    <Block>
      <h1 className="text-xl font-semibold">Solicitar acesso</h1>
      <div className="mt-6 h-32 animate-pulse rounded-md bg-muted/30" />
    </Block>
  );
}
