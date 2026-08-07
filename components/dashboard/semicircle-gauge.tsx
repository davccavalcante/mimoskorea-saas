import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

export type SemicircleGaugeProps = {
  /** Value between 0 and 100. When undefined, the gauge shows an empty state. */
  value?: number | undefined;
  /**
   * Optional projection (also 0–100). When > value, it is drawn in violet
   * indicating the AI forecast. Ignored when <= value.
   */
  projection?: number;
  label: string;
  /** Text shown at the centre when there is a value. Default: `${value}%`. */
  formattedValue?: string | undefined;
  className?: string;
};

const TOTAL_TICKS = 36;

/**
 * Semicircular gauge made of small vertical lines (wireframe style).
 * Animation:
 *  - each tick "lights up" with a small stagger (0–600ms)
 *  - the central number counts up
 * Colours:
 *  - foreground: active ticks (real value)
 *  - highlight (violet): AI projection ticks (only the extra interval)
 *  - border: still-inactive ticks
 */
export function SemicircleGauge({
  value,
  projection,
  label,
  formattedValue,
  className,
}: SemicircleGaugeProps) {
  const isEmpty = value === undefined;
  const filled = isEmpty ? 0 : Math.round((value! / 100) * TOTAL_TICKS);
  const projectedTicks =
    projection !== undefined && !isEmpty && projection > value!
      ? Math.round((projection / 100) * TOTAL_TICKS)
      : filled;

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <svg
        viewBox="0 0 200 110"
        className="w-full max-w-[240px]"
        role="img"
        aria-label={`${label}: ${
          isEmpty ? "sem dados" : (formattedValue ?? `${Math.round(value!)}%`)
        }`}
      >
        {Array.from({ length: TOTAL_TICKS }).map((_, i) => {
          const angle = (Math.PI * i) / (TOTAL_TICKS - 1); // 0 → π
          // X axis inverted to start on the left as in the wireframe
          const cx = 100 - Math.cos(angle) * 88;
          const cy = 100 - Math.sin(angle) * 88;
          const x2 = 100 - Math.cos(angle) * 100;
          const y2 = 100 - Math.sin(angle) * 100;

          const isOn = i < filled;
          const isProjected = !isOn && i < projectedTicks; // only between filled and projection

          let stroke = "var(--border)";
          if (isOn) stroke = "var(--foreground)";
          else if (isProjected) stroke = "var(--highlight)";

          // Stagger: active ticks cascade in, the projection afterwards
          const delay = isOn
            ? `${i * 18}ms`
            : isProjected
              ? `${filled * 18 + (i - filled) * 22 + 200}ms`
              : "0ms";

          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke={stroke}
              strokeWidth={2}
              strokeLinecap="round"
              className={isOn || isProjected ? "mkd-tick" : undefined}
              style={
                isOn || isProjected
                  ? ({ animationDelay: delay } as React.CSSProperties)
                  : undefined
              }
            />
          );
        })}
      </svg>

      <div className="-mt-6 flex flex-col items-center gap-0.5">
        <span className="text-3xl font-semibold num-display md:text-[40px]">
          {isEmpty ? (
            <span className="text-muted-foreground">—</span>
          ) : formattedValue ? (
            formattedValue
          ) : (
            <CountUp value={value} suffix="%" />
          )}
        </span>
        <span className="text-xs text-muted-foreground">{label}</span>

        {projection !== undefined && !isEmpty && projection > value! ? (
          <span className="mt-1 inline-flex items-center gap-1 rounded-md border border-highlight/30 bg-highlight/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-highlight">
            <span aria-hidden className="size-1.5 rounded-full bg-highlight" />
            Projeção AI · {Math.round(projection)}%
          </span>
        ) : null}
      </div>
    </div>
  );
}
