import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";

/**
 * <Suspense> boundary wrapping the whole AppShell: covers both the pages'
 * dynamic content and the client-side components inside the shell (sidebar,
 * topbar) that read URL/pathname. Required with Next 16 cacheComponents.
 */
export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <AppShell topbar={{ ctaLabel: "Novo pedido" }}>{children}</AppShell>
    </Suspense>
  );
}
