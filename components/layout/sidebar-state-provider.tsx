"use client";

import { useEffect, useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";

const STORAGE_KEY = "mkd:sidebar:open";

/**
 * Wrapper that persists the sidebar collapse state in `localStorage`.
 * The original shadcn `SidebarProvider` still writes a cookie as a side
 * effect; we accept it because localStorage is the product's source of
 * truth and the cookie remains harmless.
 *
 * SSR: the first render uses the default (`open: true`). After hydration
 * we read the key and adjust. A small visual flash may occur in sessions
 * where the user had collapsed — we prefer that over blocking on FOUC.
 */
export function SidebarStateProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(true);

  // Hydrates from localStorage on mount.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === "true") setOpen(true);
      else if (raw === "false") setOpen(false);
    } catch {
      // localStorage unavailable (private mode/SSR). Keeps the default.
    }
  }, []);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  };

  return (
    <SidebarProvider open={open} onOpenChange={handleOpenChange}>
      {children}
    </SidebarProvider>
  );
}
