"use client";

import { Moon, Sun } from "@phosphor-icons/react/dist/ssr";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * Dark/light toggle. `next-themes` is already mounted in the root layout
 * via `ThemeProvider`. This button switches between `light` and `dark`;
 * honouring the `system` preference is outside the MVP (explicit choice).
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Avoids a hydration mismatch — `resolvedTheme` is only reliable on the client.
  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === "dark";
  const next = isDark ? "light" : "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={
        // Same guard as the icon: before mounting, the server does not know
        // the resolved theme and a specific label would cause a hydration mismatch.
        mounted
          ? `Alternar para tema ${next === "dark" ? "escuro" : "claro"}`
          : "Alternar tema"
      }
      onClick={() => setTheme(next)}
      className="text-muted-foreground hover:text-foreground"
    >
      {mounted ? (
        isDark ? (
          <Sun className="size-4" aria-hidden />
        ) : (
          <Moon className="size-4" aria-hidden />
        )
      ) : (
        <span className="size-4" aria-hidden />
      )}
    </Button>
  );
}
