import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

export type DeltaBadgeProps = {
  /** Percentage or absolute variation. When undefined, shows "—". */
  value?: number;
  /** Suffix: "%" (default), "pp", "x", "" */
  suffix?: string;
  /**
   * For some metrics an increase is bad (e.g. chargeback, cost).
   * When true, inverts the colour semantics.
   */
  invert?: boolean;
  /** When "highlight", forces the violet colour (AI/projection use). */
  intent?: "auto" | "highlight" | "neutral";
  className?: string;
};

/**
 * Variation badge. Green when positive, neutral/grey when zero, violet when
 * intent=highlight (used for AI projections).
 */
export function DeltaBadge({
  value,
  suffix = "%",
  invert = false,
  intent = "auto",
  className,
}: DeltaBadgeProps) {
  if (value === undefined) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground num-tabular",
          className,
        )}
      >
        <Minus className="size-3" aria-hidden />
        <span>—</span>
      </span>
    );
  }

  const isZero = value === 0;
  const isUp = value > 0;
  const positive = invert ? !isUp : isUp;

  let palette = "border-border text-muted-foreground";
  if (intent === "highlight") {
    palette = "border-highlight/30 bg-highlight/10 text-highlight";
  } else if (!isZero) {
    palette = positive
      ? "border-foreground/20 bg-foreground text-background"
      : "border-border text-muted-foreground";
  }

  const Icon = isZero ? Minus : isUp ? ArrowUpRight : ArrowDownRight;
  const formatted = `${isUp ? "+" : ""}${value.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  })}${suffix}`;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium num-tabular",
        palette,
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      <span>{formatted}</span>
    </span>
  );
}
