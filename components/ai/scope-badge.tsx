import type { HimScope } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

const LABEL: Record<HimScope, string> = {
  catalog: "Catálogo",
  sales: "Vendas",
  marketing: "Marketing",
  finance: "Financeiro",
  logistics: "Logística",
  analytics: "Análise",
  ops: "Operações",
  system: "Sistema",
};

/**
 * Discreet chip indicating which module HIM is querying.
 * Used inside the dock's status row.
 */
export function ScopeBadge({
  scope,
  className,
}: {
  scope: HimScope;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-muted px-2 py-px text-[10px] font-medium uppercase tracking-wider text-muted-foreground",
        className,
      )}
    >
      {LABEL[scope] ?? scope}
    </span>
  );
}
