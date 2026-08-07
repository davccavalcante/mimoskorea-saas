"use client";

import { Sparkle } from "@phosphor-icons/react/dist/ssr";
import { useEffect, useState } from "react";
import { Drawer as DrawerPrimitive } from "vaul";
import { NhePanel } from "@/components/ai/nhe-panel";
import { cn } from "@/lib/utils";

/**
 * Fixed dock in the bottom-right corner.
 *
 * Estados:
 *  - Collapsed: a clickable "Pergunte ao NHE" pill with the "AO VIVO" pulse.
 *  - Expanded (desktop, >=768px): inline NhePanel.
 *  - Expanded (mobile, <768px): bottom-up vaul Drawer.
 *
 * Keyboard shortcut: Cmd/Ctrl + I toggles the panel.
 */
export function NheDock() {
  const [open, setOpen] = useState(false);
  const [initialPrompt, setInitialPrompt] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Listens to prompts fired from anywhere in the app (prompt gallery,
  // empty states, etc.). Opens the dock and sends automatically.
  useEffect(() => {
    const onPrompt = (e: Event) => {
      const detail = (e as CustomEvent<{ prompt?: string }>).detail;
      if (!detail?.prompt) return;
      setInitialPrompt(detail.prompt);
      setOpen(true);
    };
    window.addEventListener("nhe:prompt", onPrompt);
    return () => window.removeEventListener("nhe:prompt", onPrompt);
  }, []);

  if (isMobile) {
    return (
      <>
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-end p-4">
          {!open ? (
            <div className="pointer-events-auto">
              <CollapsedPill onClick={() => setOpen(true)} />
            </div>
          ) : null}
        </div>
        <DrawerPrimitive.Root open={open} onOpenChange={setOpen}>
          <DrawerPrimitive.Portal>
            <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <DrawerPrimitive.Content
              className="fixed inset-x-0 bottom-0 z-50 flex h-[85vh] flex-col rounded-t-xl bg-background outline-none"
              aria-describedby={undefined}
            >
              <DrawerPrimitive.Title className="sr-only">
                NHE
              </DrawerPrimitive.Title>
              <div
                className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-muted"
                aria-hidden
              />
              <div className="flex-1 overflow-hidden p-2">
                <NhePanel
                  initialPrompt={initialPrompt}
                  onPromptConsumed={() => setInitialPrompt(null)}
                  onClose={() => setOpen(false)}
                />
              </div>
            </DrawerPrimitive.Content>
          </DrawerPrimitive.Portal>
        </DrawerPrimitive.Root>
      </>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-end p-4 sm:p-6">
      <div className="pointer-events-auto">
        {open ? (
          <NhePanel
            initialPrompt={initialPrompt}
            onPromptConsumed={() => setInitialPrompt(null)}
            onClose={() => setOpen(false)}
          />
        ) : (
          <CollapsedPill onClick={() => setOpen(true)} />
        )}
      </div>
    </div>
  );
}

function CollapsedPill({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Abrir NHE"
      className={cn(
        "mkd-enter group inline-flex items-center gap-2 rounded-full border border-border bg-card pl-3 pr-4 py-2 shadow-lg transition-all",
        "hover:border-foreground/40 hover:shadow-xl",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <span
        aria-hidden
        className="mkd-live-dot inline-block h-1.5 w-1.5 rounded-full"
        style={{ background: "var(--live)" }}
      />
      <Sparkle
        className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-foreground"
        aria-hidden
      />
      <span className="text-[12px] font-medium tracking-tight text-foreground">
        Pergunte ao NHE
      </span>
      <kbd className="ml-1 hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
        ⌘I
      </kbd>
    </button>
  );
}
