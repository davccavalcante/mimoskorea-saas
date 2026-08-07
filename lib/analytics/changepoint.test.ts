import { describe, expect, it } from "vitest";
import {
  bucketDailyTotals,
  detectChangepoints,
  detectDailyChangepoints,
} from "./changepoint";

describe("detectChangepoints", () => {
  it("detects no break in a stable series (light noise)", () => {
    // Realistic series oscillating around ~5 (never perfectly constant).
    const noise = [5, 5.1, 4.9, 5.05, 4.95, 5.0, 5.08, 4.92, 5.03, 4.97];
    const stable = Array.from(
      { length: 24 },
      (_, i) => noise[i % noise.length]!,
    );
    expect(detectChangepoints(stable)).toHaveLength(0);
  });

  it("detects the regime shift near the break point", () => {
    const seg1 = [5, 4.8, 5.2, 4.9, 5.1, 5.0, 4.95, 5.05, 5.0, 4.9, 5.1, 5.0];
    const seg2 = [50, 49, 51, 50.5, 49.5, 50, 51, 49, 50, 50.5, 49.5, 50];
    const points = detectChangepoints([...seg1, ...seg2]);
    expect(points.length).toBeGreaterThan(0);
    const first = points[0]!;
    // The real break is at index 12; BOCD confirms a few steps later.
    expect(first.index).toBeGreaterThanOrEqual(12);
    expect(first.index).toBeLessThanOrEqual(18);
    expect(first.probability).toBeGreaterThan(0);
  });
});

describe("bucketDailyTotals", () => {
  const now = Date.parse("2026-07-10T12:00:00Z");

  it("aggregates values per UTC day into contiguous buckets", () => {
    const series = bucketDailyTotals(
      [
        { date: "2026-07-10T09:00:00Z", amount: 100 },
        { date: "2026-07-10T20:00:00Z", amount: 50 },
        { date: "2026-07-09T10:00:00Z", amount: 30 },
      ],
      3,
      now,
    );
    expect(series).toHaveLength(3);
    expect(series.map((p) => p.date)).toEqual([
      "2026-07-08",
      "2026-07-09",
      "2026-07-10",
    ]);
    expect(series[0]!.value).toBe(0);
    expect(series[1]!.value).toBe(30);
    expect(series[2]!.value).toBe(150);
  });

  it("ignores events outside the window", () => {
    const series = bucketDailyTotals(
      [{ date: "2026-01-01T00:00:00Z", amount: 999 }],
      3,
      now,
    );
    expect(series.reduce((s, p) => s + p.value, 0)).toBe(0);
  });
});

describe("detectDailyChangepoints", () => {
  it("attaches the date to the break point", () => {
    const points = [
      ...Array.from({ length: 10 }, (_, i) => ({
        date: `2026-06-${String(i + 1).padStart(2, "0")}`,
        value: 5,
      })),
      ...Array.from({ length: 10 }, (_, i) => ({
        date: `2026-06-${String(i + 11).padStart(2, "0")}`,
        value: 80,
      })),
    ];
    const cps = detectDailyChangepoints(points);
    expect(cps.length).toBeGreaterThan(0);
    expect(cps[0]!.date).toMatch(/^2026-06-/);
  });
});
