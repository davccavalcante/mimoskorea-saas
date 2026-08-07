import { Eye } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Admin preview bar: switches `/dashboard` between the executive view and
 * each sector's dedicated panel (via `?perfil=`) without switching
 * sessions. Rendered only for the global admin / Administration. Makes
 * visible a capability that previously existed only through the URL.
 */
const PERFIS = [
  { key: "", label: "Executivo" },
  { key: "vendas", label: "Vendas" },
  { key: "marketing", label: "Marketing" },
  { key: "logistica", label: "Logística" },
  { key: "analise", label: "Análise" },
] as const;

export function DashboardPreviewBar({ current }: { current: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border/50 pb-3">
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Eye className="size-3.5" aria-hidden />
        Ver painel como:
      </span>
      {PERFIS.map((p) => {
        const active = current === p.key;
        const href = p.key ? `/dashboard?perfil=${p.key}` : "/dashboard";
        return (
          <Link
            key={p.key || "exec"}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs transition",
              active
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {p.label}
          </Link>
        );
      })}
    </div>
  );
}
