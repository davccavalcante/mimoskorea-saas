import { cn } from "@/lib/utils";

export type LivePulseProps = {
  /** When false, shows the static grey dot (degraded/disconnected). */
  active?: boolean;
  /** Text to the right of the dot. Default: "AO VIVO". */
  label?: string;
  /** When set, shows the last-update timestamp. */
  lastUpdated?: string;
  className?: string;
};

/**
 * "AO VIVO" indicator — a green dot with a continuous breathing motion.
 * Surgical use of the brand green: it lights up only when live channels
 * are actually answering (the page passes `active` from real data).
 */
export function LivePulse({
  active = true,
  label = "AO VIVO",
  lastUpdated,
  className,
}: LivePulseProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider",
        active ? "text-foreground" : "text-muted-foreground",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span className="relative inline-flex size-2">
        <span
          className={cn(
            "inline-flex size-2 rounded-full",
            active ? "mkd-live-dot bg-live" : "bg-muted-foreground/40",
          )}
          aria-hidden
        />
      </span>
      <span>{label}</span>
      {lastUpdated ? (
        <>
          <span aria-hidden className="text-border">
            ·
          </span>
          <span className="font-normal normal-case tracking-normal text-muted-foreground">
            {lastUpdated}
          </span>
        </>
      ) : null}
    </span>
  );
}
