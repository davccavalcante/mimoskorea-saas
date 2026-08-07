import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Block } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetAction } from "./actions";

export const metadata: Metadata = { title: "Definir nova senha" };

interface ResetPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default function ResetPage({ searchParams }: ResetPageProps) {
  return (
    <Suspense fallback={<ResetShell />}>
      <ResetForm searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetForm({ searchParams }: ResetPageProps) {
  const sp = await searchParams;
  return (
    <Block>
      <h1 className="text-xl font-semibold">Definir nova senha</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Use o link enviado por e-mail para chegar aqui. Esta página exige sessão
        temporária.
      </p>

      <form action={resetAction} className="mt-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">Nova senha</span>
          <Input
            type="password"
            name="password"
            minLength={8}
            required
            autoComplete="new-password"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">Confirmar nova senha</span>
          <Input
            type="password"
            name="confirm"
            minLength={8}
            required
            autoComplete="new-password"
          />
        </label>
        {sp.error ? (
          <p className="text-xs text-destructive">
            {decodeURIComponent(sp.error)}
          </p>
        ) : null}
        <Button type="submit" size="sm">
          Definir senha
        </Button>
      </form>

      <p className="mt-6 text-xs text-muted-foreground">
        <Link href="/login" className="hover:underline">
          ← Voltar para login
        </Link>
      </p>
    </Block>
  );
}

function ResetShell() {
  return (
    <Block>
      <h1 className="text-xl font-semibold">Definir nova senha</h1>
      <div className="mt-6 h-32 animate-pulse rounded-md bg-muted/30" />
    </Block>
  );
}
