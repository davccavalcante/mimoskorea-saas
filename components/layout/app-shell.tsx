import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar, type AppTopbarProps } from "@/components/layout/app-topbar";
import { CommandPalette } from "@/components/layout/command-palette";
import { NheDock } from "@/components/layout/nhe-dock";
import { SidebarStateProvider } from "@/components/layout/sidebar-state-provider";
import { SidebarInset } from "@/components/ui/sidebar";
import { getSession } from "@/lib/auth/server";

export type AppShellProps = {
  children: React.ReactNode;
  topbar?: AppTopbarProps;
};

/**
 * Layers:
 *   1. Page background                  → bg-background
 *   2. Main container                   → SidebarStateProvider (flex + localStorage persistence)
 *   3. Left sidebar (with toggle)       → AppSidebar
 *   4. Main content area                → SidebarInset
 *   5. Top navigation bar               → AppTopbar
 *   6. Content slot (children)          → <main>
 *   7. Floating NHE dock (assistant)    → NheDock
 *
 * Layers 7+ (Header/Tabs/Section/Block/Card) live inside each page.tsx
 * using the `PageHeader`, `Section` and `Block` primitives.
 */
export async function AppShell({ children, topbar }: AppShellProps) {
  const session = await getSession();
  const isOwner = session?.role === "owner";
  const sector = session?.sector;
  // The topbar bell links to /ops/notifications, restricted to Administration.
  const canSeeOps = isOwner || sector === "administracao";
  return (
    <SidebarStateProvider>
      <AppSidebar sector={sector} isOwner={isOwner} />
      {/* CommandPalette receives the same sector scope (further below). */}
      {/*
        suppressHydrationWarning is required here because password-manager
        extensions (Proton Pass, 1Password, LastPass, Bitwarden) inject
        attributes such as `data-protonpass-form=""` on <main> when they
        detect the NHE composer's <textarea>. The attribute exists only in
        the client DOM, causing a hydration mismatch. The flag does not
        silence real mismatches in descendants.
      */}
      <SidebarInset className="bg-background" suppressHydrationWarning>
        <AppTopbar {...topbar} canSeeOps={canSeeOps} />
        <main id="main-content" className="flex-1 overflow-auto">
          {children}
        </main>
        <NheDock />
        <CommandPalette sector={sector} isOwner={isOwner} />
      </SidebarInset>
    </SidebarStateProvider>
  );
}
