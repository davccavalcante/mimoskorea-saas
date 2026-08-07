import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";
import { DeltaBadge, type DeltaBadgeProps } from "./delta-badge";
import { Sparkline, type SparklineProps } from "./sparkline";

export type KpiStatProps = {
  label: string;
  /**
   * Raw numeric value. When set, it animates (count-up).
   * For pre-formatted text use `valueText`.
   */
  value?: number | undefined;
  /** Pre-formatted text (e.g. "R$ 15.890"). Used instead of `value` when present. */
  valueText?: string | undefined;
  /** Number prefix (e.g. "R$ "). */
  prefix?: string;
  /** Number suffix (e.g. "%"). */
  suffix?: string;
  /** Decimal places for the count-up. */
  decimals?: number;
  /** Secondary line (e.g. "tasks in progress"). */
  caption?: string | undefined;
  /** Variation vs. the previous period. */
  delta?: DeltaBadgeProps;
  /** Series for an optional sparkline. */
  trend?: SparklineProps["data"];
  /** Sparkline tone. */
  trendTone?: SparklineProps["tone"];
  /** When set, turns into a link ("see more"). */
  href?: string;
  /** Number typography size. Default "lg". */
  size?: "md" | "lg" | "xl";
  className?: string;
};

const SIZE_CLASS: Record<NonNullable<KpiStatProps["size"]>, string> = {
  md: "text-2xl md:text-[28px]",
  lg: "text-3xl md:text-[40px]",
  xl: "text-4xl md:text-[56px] leading-none",
};

/**
 * Hero metric card. Minimalist variant (no border) to blend into the hero's
 * cream surface. With a value, it animates in with count-up + sparkline +
 * delta. When empty, shows a stable "—".
 */
export function KpiStat({
  label,
  value,
  valueText,
  prefix,
  suffix,
  decimals,
  caption,
  delta,
  trend,
  trendTone = "auto",
  href,
  size = "lg",
  className,
}: KpiStatProps) {
  const hasValue = valueText !== undefined || value !== undefined;

  const numberNode = valueText ? (
    <span>{valueText}</span>
  ) : (
    <CountUp
      value={value}
      prefix={prefix}
      suffix={suffix}
      decimals={decimals}
    />
  );

  const inner = (
    <>
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            "font-semibold num-display",
            SIZE_CLASS[size],
            !hasValue && "text-muted-foreground",
          )}
        >
          {numberNode}
        </span>
        {delta ? <DeltaBadge {...delta} /> : null}
      </div>

      {trend ? (
        <Sparkline
          data={trend}
          tone={trendTone}
          width={140}
          height={28}
          ariaLabel={`Tendência de ${label}`}
        />
      ) : null}

      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span>{label}</span>
        {caption ? (
          <>
            <span aria-hidden>·</span>
            <span>{caption}</span>
          </>
        ) : null}
        {href ? <ArrowRight className="size-3.5" aria-hidden /> : null}
      </div>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          "group flex flex-col gap-1.5 rounded-md outline-none transition-colors",
          "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {inner}
      </Link>
    );
  }

  return <div className={cn("flex flex-col gap-1.5", className)}>{inner}</div>;
}
