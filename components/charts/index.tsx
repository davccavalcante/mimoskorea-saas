"use client";

/**
 * Recharts wrappers for pervasive use in /analytics, /marketing, /finance.
 *
 * Each component:
 *  - is client-side (recharts depends on window).
 *  - uses the design's colour tokens (text-foreground, currentColor for axes).
 *  - takes minimal `data`; inline configuration keeps call-sites lean.
 *  - is responsive via ResponsiveContainer.
 *
 * HeatmapGrid is CSS-grid based (no chart lib); Venn/Flowchart remain out.
 */

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

const PALETTE = [
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
];

/** Palette color always defined (satisfies noUncheckedIndexedAccess). */
const paletteColor = (i: number): string =>
  PALETTE[i % PALETTE.length] ?? "#0ea5e9";

const AXIS_PROPS = {
  stroke: "currentColor",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
};

const TOOLTIP_STYLE: React.CSSProperties = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  fontSize: 12,
};

function Wrap({
  height = 240,
  children,
}: {
  height?: number | undefined;
  children: React.ReactElement;
}) {
  return (
    <div style={{ height, width: "100%" }}>
      <ResponsiveContainer>{children}</ResponsiveContainer>
    </div>
  );
}

// ---------------- LINE ----------------
export function LineChartView({
  data,
  xKey,
  series,
  height,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  series: { key: string; label: string; color?: string }[];
  height?: number;
}) {
  return (
    <Wrap height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        <XAxis dataKey={xKey} {...AXIS_PROPS} />
        <YAxis {...AXIS_PROPS} />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {series.map((s, i) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color ?? paletteColor(i)}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    </Wrap>
  );
}

// ---------------- AREA ----------------
export function AreaChartView({
  data,
  xKey,
  series,
  stacked,
  height,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  series: { key: string; label: string; color?: string }[];
  stacked?: boolean;
  height?: number;
}) {
  return (
    <Wrap height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        <XAxis dataKey={xKey} {...AXIS_PROPS} />
        <YAxis {...AXIS_PROPS} />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {series.map((s, i) => {
          const c = s.color ?? paletteColor(i);
          return (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={c}
              fill={c}
              fillOpacity={0.25}
              {...(stacked ? { stackId: "stack" } : {})}
            />
          );
        })}
      </AreaChart>
    </Wrap>
  );
}

// ---------------- BAR ----------------
export function BarChartView({
  data,
  xKey,
  series,
  layout = "horizontal",
  height,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  series: { key: string; label: string; color?: string }[];
  layout?: "horizontal" | "vertical";
  height?: number;
}) {
  return (
    <Wrap height={height}>
      <BarChart
        data={data}
        layout={layout}
        margin={{
          top: 8,
          right: 8,
          left: layout === "vertical" ? 40 : -8,
          bottom: 0,
        }}
      >
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        {layout === "horizontal" ? (
          <>
            <XAxis dataKey={xKey} {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} />
          </>
        ) : (
          <>
            <XAxis type="number" {...AXIS_PROPS} />
            <YAxis dataKey={xKey} type="category" {...AXIS_PROPS} width={120} />
          </>
        )}
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color ?? paletteColor(i)}
            radius={[3, 3, 0, 0]}
          />
        ))}
      </BarChart>
    </Wrap>
  );
}

// ---------------- PIE ----------------
export function PieChartView({
  data,
  height,
}: {
  data: { name: string; value: number; color?: string }[];
  height?: number;
}) {
  return (
    <Wrap height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={50}
          outerRadius={90}
          paddingAngle={2}
        >
          {data.map((d, i) => (
            <Cell key={d.name} fill={d.color ?? paletteColor(i)} />
          ))}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </Wrap>
  );
}

// ---------------- RADAR ----------------
export function RadarChartView({
  data,
  axisKey,
  series,
  height,
}: {
  data: Record<string, number | string>[];
  axisKey: string;
  series: { key: string; label: string; color?: string }[];
  height?: number;
}) {
  return (
    <Wrap height={height}>
      <RadarChart data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey={axisKey} fontSize={11} stroke="currentColor" />
        <PolarRadiusAxis fontSize={10} stroke="currentColor" />
        {series.map((s, i) => {
          const c = s.color ?? paletteColor(i);
          return (
            <Radar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stroke={c}
              fill={c}
              fillOpacity={0.3}
            />
          );
        })}
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </RadarChart>
    </Wrap>
  );
}

// ---------------- BUBBLE / SCATTER ----------------
export function BubbleChartView({
  data,
  xKey,
  yKey,
  zKey,
  name = "Itens",
  height,
}: {
  data: Record<string, number | string>[];
  xKey: string;
  yKey: string;
  zKey: string;
  name?: string;
  height?: number;
}) {
  return (
    <Wrap height={height}>
      <ScatterChart margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        <XAxis type="number" dataKey={xKey} name={xKey} {...AXIS_PROPS} />
        <YAxis type="number" dataKey={yKey} name={yKey} {...AXIS_PROPS} />
        <ZAxis type="number" dataKey={zKey} range={[60, 800]} name={zKey} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          cursor={{ strokeDasharray: "3 3" }}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Scatter name={name} data={data} fill={paletteColor(0)} />
      </ScatterChart>
    </Wrap>
  );
}

// ---------------- HEATMAP (CSS-grid) ----------------
export function HeatmapGrid({
  rows,
  cols,
  data,
  height,
}: {
  rows: string[];
  cols: string[];
  /** Map: rowKey-colKey → 0..1 (intensidade). */
  data: Record<string, number>;
  height?: number;
}) {
  const containerStyle: React.CSSProperties = height
    ? { minHeight: height }
    : {};
  return (
    <div className="w-full overflow-x-auto" style={containerStyle}>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="border-b border-border p-1.5 text-left text-muted-foreground" />
            {cols.map((c) => (
              <th
                key={c}
                className="border-b border-border p-1.5 font-medium text-muted-foreground"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <td className="border-b border-border/50 p-1.5 font-medium text-muted-foreground">
                {r}
              </td>
              {cols.map((c) => {
                const key = `${r}-${c}`;
                const v = data[key] ?? 0;
                const opacity = Math.max(0.05, Math.min(1, v));
                return (
                  <td
                    key={key}
                    className="border-b border-border/50 p-1.5 text-center text-[10px]"
                    style={{
                      background: `rgba(14,165,233,${opacity})`,
                      color: opacity > 0.6 ? "#fff" : "inherit",
                    }}
                    title={`${r} × ${c}: ${v.toFixed(2)}`}
                  >
                    {v > 0 ? v.toFixed(2) : "·"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
