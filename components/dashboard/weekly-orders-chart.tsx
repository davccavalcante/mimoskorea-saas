import { cn } from "@/lib/utils";

export type WeeklyOrdersDatum = {
  /** Short day label (Seg, Ter, Qua…). */
  day: string;
  /** Number of orders on the day. */
  count: number;
  /** When true, the bar is drawn in green (live — the day in progress). */
  isLive?: boolean;
};

export type WeeklyOrdersChartProps = {
  data?: WeeklyOrdersDatum[] | undefined;
  /** Upper bound of the Y axis. Auto-computed when absent. */
  maxY?: number;
  className?: string;
};

/**
 * Minimalist hero bar chart (wireframe style).
 * - Black bars cascading in (mkd-bar, 60ms stagger).
 * - With `isLive=true` the in-progress day's bar is green (live).
 * - Without `data`, a hatched skeleton — no fake numbers.
 */
export function WeeklyOrdersChart({
  data,
  maxY,
  className,
}: WeeklyOrdersChartProps) {
  const placeholderDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const series: WeeklyOrdersDatum[] =
    data ?? placeholderDays.map((day) => ({ day, count: 0 }));

  const ceiling = maxY ?? Math.max(10, ...series.map((d) => d.count || 0));
  const ticks = [ceiling, Math.round(ceiling / 2), 0];
  const isEmpty = !data;

  return (
    <div className={cn("flex w-full gap-3", className)}>
      {/* Y axis */}
      <div
        className="flex flex-col justify-between py-1 text-[11px] text-muted-foreground num-tabular"
        aria-hidden
      >
        {ticks.map((t) => (
          // The skeleton prints no axis numbers — no values without a source.
          <span key={t}>{isEmpty ? "" : t}</span>
        ))}
      </div>

      {/* Plot area */}
      <div className="flex flex-1 flex-col">
        <div
          className="relative grid flex-1 items-end gap-2"
          style={{
            gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
            minHeight: 140,
          }}
          role="img"
          aria-label={
            isEmpty
              ? "Gráfico de pedidos da semana: aguardando dados"
              : "Pedidos da semana"
          }
        >
          {series.map((d, idx) => {
            const height = isEmpty
              ? 60 + ((d.day.charCodeAt(0) * 13) % 40) // stable decorative heights
              : Math.max(2, (d.count / ceiling) * 100);
            return (
              <div
                key={d.day}
                className={cn(
                  "group relative flex h-full items-end justify-center",
                )}
              >
                <div
                  className={cn(
                    "mkd-bar w-full rounded-t-sm",
                    isEmpty
                      ? "bg-hatch border border-border/60"
                      : d.isLive
                        ? "bg-live"
                        : "bg-foreground",
                  )}
                  style={{
                    height: `${height}%`,
                    animationDelay: `${idx * 60}ms`,
                  }}
                />
                {!isEmpty ? (
                  <span className="pointer-events-none absolute -top-5 text-[11px] font-medium num-tabular opacity-0 transition-opacity group-hover:opacity-100">
                    {d.count}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* X axis */}
        <div
          className="mt-2 grid gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground"
          style={{
            gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          }}
        >
          {series.map((d) => (
            <span
              key={d.day}
              className={cn(
                "text-center",
                d.isLive && "font-medium text-foreground",
              )}
            >
              {d.day}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
