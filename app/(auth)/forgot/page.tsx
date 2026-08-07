import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Block } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { forgotAction } from "./actions";

export const metadata: Metadata = { title: "Recuperar senha" };

interface ForgotPageProps {
  searchParams: Promise<{ sent?: string; error?: string }>;
}

export default function ForgotPage({ searchParams }: ForgotPageProps) {
  return (
    <Suspense fallback={<ForgotShell />}>
      <ForgotForm searchParams={searchParams} />
    </Suspense>
  );
}

async function ForgotForm({ searchParams }: ForgotPageProps) {
  const sp = await searchParams;
  return (
    <Block>
      <h1 className="text-xl font-semibold">Recuperar senha</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Enviaremos um link mágico para redefinir sua senha.
      </p>

      {sp.sent ? (
        <p className="mt-4 rounded-md border border-border bg-muted/30 p-3 text-sm">
          Se o e-mail estiver cadastrado, o link foi enviado. Verifique sua
          caixa.
        </p>
      ) : (
        <form action={forgotAction} className="mt-6 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">E-mail</span>
            <Input type="email" name="email" required autoComplete="email" />
          </label>
          {sp.error ? (
            <p className="text-xs text-destructive">
              {decodeURIComponent(sp.error)}
            </p>
          ) : null}
          <Button type="submit" size="sm">
            Enviar link
          </Button>
        </form>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        <Link href="/login" className="hover:underline">
          ← Voltar para login
        </Link>
      </p>
    </Block>
  );
}

function ForgotShell() {
  return (
    <Block>
      <h1 className="text-xl font-semibold">Recuperar senha</h1>
      <div className="mt-6 h-24 animate-pulse rounded-md bg-muted/30" />
    </Block>
  );
}
