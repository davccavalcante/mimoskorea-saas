"use client";

import { Bell, MagnifyingGlass, Plus } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

export type AppTopbarProps = {
  /** Page-specific action slots, rendered to the right of the search. */
  actions?: React.ReactNode;
  /** Primary CTA text (black button). When absent, hidden. */
  ctaLabel?: string;
  /** CTA handler. */
  onCtaClick?: () => void;
  /** Label shown inside the search trigger. */
  searchPlaceholder?: string;
  /** Shows the notifications bell (Administration only; set by AppShell). */
  canSeeOps?: boolean;
};

/**
 * Layer: the top navigation bar.
 * Responsibilities:
 *   - sidebar toggle
 *   - global search trigger (opens the Cmd/Ctrl+K palette)
 *   - notifications shortcut (Administration) + theme toggle
 *   - contextual primary CTA (e.g. "Novo pedido")
 */
export function AppTopbar({
  actions,
  ctaLabel,
  onCtaClick,
  searchPlaceholder = "Buscar módulos, integrações, páginas…",
  canSeeOps = false,
}: AppTopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-(--topbar-height) items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <SidebarTrigger className="-ml-1" aria-label="Alternar barra lateral" />

      <Separator
        orientation="vertical"
        className="mr-1 h-5 data-[orientation=vertical]:h-5"
      />

      {/* Global search: a real trigger for the command palette (same surface
          as Cmd/Ctrl+K), not a decorative input. */}
      <div className="max-w-xl flex-1">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("mkd:palette"))}
          aria-label="Abrir busca global"
          className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
        >
          <MagnifyingGlass className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate text-left">{searchPlaceholder}</span>
          <Kbd>⌘K</Kbd>
        </button>
      </div>

      {/* Page actions */}
      <div className="ml-auto flex items-center gap-1">
        {actions}

        <ThemeToggle />

        {canSeeOps ? (
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
          >
            <Link href="/ops/notifications" aria-label="Notificações">
              <Bell className="size-4" />
            </Link>
          </Button>
        ) : null}

        {ctaLabel ? (
          <Button
            size="sm"
            onClick={onCtaClick}
            className="ml-2 gap-1.5 bg-foreground text-background hover:bg-foreground/90"
          >
            <Plus className="size-4" aria-hidden />
            {ctaLabel}
          </Button>
        ) : null}
      </div>
    </header>
  );
}
