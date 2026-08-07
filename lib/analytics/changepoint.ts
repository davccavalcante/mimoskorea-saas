/**
 * Regime-change (changepoint) detection — closes the "no change detection"
 * gap. Wraps `@takk/bayeschangepoint` (online Bayesian BOCD, zero-dep).
 *
 * MKD use: detecting regime shifts in real daily series (GMV, ROAS, SKU
 * price) — when sales spike/plunge, when a campaign's ROAS moves to a new
 * plateau. Computes over real data only; never fabricates a series.
 */
import { createDetector, type DetectorConfig } from "@takk/bayeschangepoint";

export interface Changepoint {
  /** Index in the series where the break was detected. */
  readonly index: number;
  /** Posterior changepoint probability at that step, 0..1. */
  readonly probability: number;
  /** Observed value at the break point. */
  readonly value: number;
}

/**
 * Default config for daily (retail) series. `warmup:7` calibrates the
 * baseline (one week) from real data before detecting; `threshold:0.5` is
 * the package's balanced default (avoids false positives). Both overridable.
 */
const DAILY_DEFAULTS: DetectorConfig = {
  warmup: 7,
  changepointThreshold: 0.5,
};

/**
 * Runs the online detector over a numeric series and returns the confirmed
 * break points (outside the warmup period). Deterministic.
 */
export function detectChangepoints(
  series: readonly number[],
  config?: DetectorConfig,
): Changepoint[] {
  const merged: DetectorConfig = { ...DAILY_DEFAULTS, ...config };
  const detector = createDetector(merged);
  // BOCD is born at run-length 0 (a changepoint by definition), so the
  // first `detectionWindow` steps after warmup are an initialization
  // transient — we ignore them to avoid reporting a false break at startup.
  const settle = merged.detectionWindow ?? 5;
  const points: Changepoint[] = [];
  let bocdSteps = 0;
  series.forEach((value, index) => {
    const result = detector.observe(value);
    if (result.warming) return;
    bocdSteps += 1;
    if (bocdSteps <= settle) return;
    if (result.isChangepoint) {
      points.push({ index, probability: result.changepointProbability, value });
    }
  });
  return points;
}

export interface DailyPoint {
  /** UTC date in YYYY-MM-DD format. */
  readonly date: string;
  readonly value: number;
}

function dayKeyUtc(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/**
 * Aggregates date+value events into `days` contiguous daily buckets ending
 * today (UTC), summing values per day. Days without events stay at zero.
 * Returns oldest to newest.
 */
export function bucketDailyTotals(
  events: readonly { date: Date | string | number; amount: number }[],
  days: number,
  nowMs: number = Date.now(),
): DailyPoint[] {
  const span = Math.max(1, Math.floor(days));
  const buckets = new Map<string, number>();
  for (let i = span - 1; i >= 0; i--) {
    buckets.set(dayKeyUtc(nowMs - i * 86_400_000), 0);
  }
  for (const ev of events) {
    const ms =
      ev.date instanceof Date
        ? ev.date.getTime()
        : typeof ev.date === "number"
          ? ev.date
          : Date.parse(ev.date);
    if (!Number.isFinite(ms)) continue;
    const key = dayKeyUtc(ms);
    if (buckets.has(key))
      buckets.set(key, (buckets.get(key) ?? 0) + (Number(ev.amount) || 0));
  }
  return Array.from(buckets.entries()).map(([date, value]) => ({
    date,
    value,
  }));
}

/** Attaches the date to the changepoint when the series came from `bucketDailyTotals`. */
export interface DatedChangepoint extends Changepoint {
  readonly date: string;
}

export function detectDailyChangepoints(
  points: readonly DailyPoint[],
  config?: DetectorConfig,
): DatedChangepoint[] {
  const values = points.map((p) => p.value);
  return detectChangepoints(values, config).map((cp) => ({
    ...cp,
    date: points[cp.index]?.date ?? "",
  }));
}
