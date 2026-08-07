import { Plug } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type IntegrationEmptyProps = {
  /** Integrations that need connecting (e.g. ["WooCommerce", "Linx"]) */
  channels?: string[] | undefined;
  /** Short explanatory text. */
  message?: string | undefined;
  /** Compact size for use inside smaller cards. */
  size?: "sm" | "md" | undefined;
  className?: string | undefined;
};

/**
 * Standardized empty state: appears in every card/section that has no real
 * data yet. Points the user to Settings → Integrations.
 *
 * Project policy: do NOT render mocked numbers. When data is unavailable,
 * show this component.
 */
export function IntegrationEmpty({
  channels,
  message,
  size = "md",
  className,
}: IntegrationEmptyProps) {
  const compact = size === "sm";
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border text-center",
        compact ? "p-3" : "p-6",
        className,
      )}
    >
      <Plug
        className={cn("text-muted-foreground", compact ? "size-3.5" : "size-5")}
        aria-hidden
      />
      <div className="flex flex-col gap-0.5">
        <p
          className={cn(
            "font-medium text-foreground",
            compact ? "text-xs" : "text-sm",
          )}
        >
          {message ?? "Aguardando integração"}
        </p>
        {channels && channels.length > 0 ? (
          <p
            className={cn(
              "text-muted-foreground",
              compact ? "text-[11px]" : "text-xs",
            )}
          >
            Conecte {formatList(channels)} para ver dados aqui.
          </p>
        ) : null}
      </div>
      {!compact && (
        <Link
          href="/settings/integrations"
          className="mt-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
        >
          Ir para Integrações →
        </Link>
      )}
    </div>
  );
}

function formatList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0] ?? ""} ou ${items[1] ?? ""}`;
  return `${items.slice(0, -1).join(", ")} ou ${items.at(-1) ?? ""}`;
}
