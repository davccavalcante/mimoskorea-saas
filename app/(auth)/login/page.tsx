import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Block } from "@/components/layout/section";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginShell />}>
      <LoginPageInner searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginPageInner({ searchParams }: LoginPageProps) {
  const sp = await searchParams;
  return (
    <Block>
      <h1 className="text-xl font-semibold">Entrar</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Use o e-mail corporativo MKD cadastrado.
      </p>

      <LoginForm next={sp.next} serverError={sp.error} />

      <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground">
        <Link href="/forgot" className="hover:underline">
          Esqueci a senha
        </Link>
        <Link href="/signup" className="hover:underline">
          Solicitar acesso
        </Link>
      </div>
    </Block>
  );
}

function LoginShell() {
  return (
    <Block>
      <h1 className="text-xl font-semibold">Entrar</h1>
      <div className="mt-6 h-32 animate-pulse rounded-md bg-muted/30" />
    </Block>
  );
}
