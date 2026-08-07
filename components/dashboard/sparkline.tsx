import { cn } from "@/lib/utils";

export type SparklineProps = {
  /** Numeric series. When empty/undefined, shows a grey dashed line. */
  data?: number[];
  /** SVG width/height (in px). */
  width?: number;
  height?: number;
  /** "auto" uses green if rising at the end, neutral otherwise. */
  tone?: "auto" | "neutral" | "positive" | "highlight";
  className?: string;
  ariaLabel?: string;
};

/**
 * Minimalist sparkline (SVG, no libs). Uses stroke-dasharray to draw
 * progressively on entry. No fill, for visual lightness.
 */
export function Sparkline({
  data,
  width = 120,
  height = 32,
  tone = "auto",
  className,
  ariaLabel = "Tendência",
}: SparklineProps) {
  const isEmpty = !data || data.length < 2;

  if (isEmpty) {
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className={cn("overflow-visible", className)}
        role="img"
        aria-label={`${ariaLabel}: sem dados`}
      >
        <line
          x1={2}
          y1={height / 2}
          x2={width - 2}
          y2={height / 2}
          stroke="var(--border)"
          strokeWidth={1.25}
          strokeDasharray="3 4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const series = data!;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const stepX = (width - 4) / (series.length - 1);

  const points = series.map((v, i) => {
    const x = 2 + i * stepX;
    const y = height - 2 - ((v - min) / span) * (height - 4);
    return [x, y] as const;
  });

  const d = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");

  // Tone resolution
  let stroke: string;
  if (tone === "highlight") stroke = "var(--highlight)";
  else if (tone === "positive") stroke = "var(--live)";
  else if (tone === "auto") {
    const first = series[0] ?? 0;
    const lastValue = series[series.length - 1] ?? 0;
    const goingUp = lastValue >= first;
    stroke = goingUp ? "var(--foreground)" : "var(--muted-foreground)";
  } else {
    stroke = "var(--muted-foreground)";
  }

  // Approximation of the line length — for the drawing animation
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i];
    const b = points[i - 1];
    if (!a || !b) continue;
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    length += Math.sqrt(dx * dx + dy * dy);
  }

  const last = points[points.length - 1] ?? ([0, 0] as const);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={cn("overflow-visible", className)}
      role="img"
      aria-label={ariaLabel}
    >
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mkd-draw"
        style={{ ["--mkd-dash" as string]: length.toFixed(0) }}
      />
      <circle cx={last[0]} cy={last[1]} r={2} fill={stroke} />
    </svg>
  );
}
