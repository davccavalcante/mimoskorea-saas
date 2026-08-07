"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { filterNav, navConfig } from "@/lib/nav";
import type { Sector } from "@/lib/state/types";

/**
 * Global command palette, reachable via Cmd/Ctrl + K.
 * Used for fast navigation across modules. Shows only the user's sector
 * routes (owner/administracao see everything).
 */
export function CommandPalette({
  sector,
  isOwner = false,
}: {
  sector?: Sector | undefined;
  isOwner?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const groups = filterNav(navConfig, { sector, isOwner });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    // Fired by the topbar search trigger (mouse path to the same palette).
    const onOpenEvent = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mkd:palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mkd:palette", onOpenEvent);
    };
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Navegação rápida"
      description="Pesquise módulos, integrações e ações"
    >
      <CommandInput placeholder="Buscar módulo, integração, página…" />
      <CommandList>
        <CommandEmpty>Nada encontrado.</CommandEmpty>
        {groups.map((group, idx) => (
          <div key={idx}>
            <CommandGroup heading={group.label ?? "Painel"}>
              {group.items.map((item) => (
                <CommandItem
                  key={item.href}
                  value={`${item.label} ${item.href}`}
                  onSelect={() => go(item.href)}
                >
                  {item.icon ? (
                    <item.icon className="size-4" aria-hidden />
                  ) : null}
                  <span>{item.label}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground">
                    {item.href}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
            {idx < groups.length - 1 && <CommandSeparator />}
          </div>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
