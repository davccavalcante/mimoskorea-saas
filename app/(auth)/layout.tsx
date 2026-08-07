import type { Metadata } from "next";
import Link from "next/link";

import { MkdWordmark } from "@/components/layout/mkd-logo";

export const metadata: Metadata = {
  title: { default: "Acesso", template: "%s · MKD SaaS" },
};

/**
 * Neutral layout for the `(auth)` group. No AppShell; only a centered card.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 py-12">
        <Link
          href="/"
          aria-label="Mimos Korea Design · Início"
          className="text-foreground"
        >
          <MkdWordmark className="h-11" />
        </Link>
        <div className="w-full">{children}</div>
        <p className="text-center text-xs text-muted-foreground">
          Mimos Korea Design · Acesso interno
        </p>
      </div>
    </main>
  );
}
