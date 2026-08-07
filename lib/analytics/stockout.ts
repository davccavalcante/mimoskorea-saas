/**
 * Stockout forecast (Phase D) — wraps `@takk/bayespredicts`.
 *
 * Model: a SKU's daily demand as a Poisson process with rate λ under a
 * Gamma posterior (conjugate): `fromPrior(prior, unitsSold, windowDays)`.
 * Transparent, calibrated outputs:
 *  - days until stockout = stock/λ, with a credible interval (the inversion
 *    is monotonic: high λ → early stockout);
 *  - P(stockout ≤ T days) = P(λ ≥ stock/T) = 1 − CDF(stock/T).
 *
 * Honest by construction: with little sales history the interval is wide —
 * the caller must show the interval, never just the mean (constitution #4,
 * no magic numbers).
 */
import { DEFAULT_GAMMA_PRIOR, GammaPosterior } from "@takk/bayespredicts";

export interface StockoutForecast {
  /** Mean demand rate (units/day) from the posterior. */
  readonly dailyRateMean: number;
  /** 90% credible interval of the rate. */
  readonly dailyRateLow: number;
  readonly dailyRateHigh: number;
  /** Days until stockout (median of the rate posterior). */
  readonly daysToStockoutMedian: number;
  /** 90% credible interval of the days until stockout. */
  readonly daysToStockoutEarly: number;
  readonly daysToStockoutLate: number;
  /** P(stockout in ≤ 30 days), 0..1. */
  readonly probStockout30d: number;
  /** Sample used (units sold in the window). */
  readonly unitsSold: number;
  readonly windowDays: number;
}

/**
 * Stockout forecast for one SKU. `stock` = current balance; `unitsSold` =
 * sales within `windowDays`. Returns null for degenerate inputs (no stock).
 */
export function forecastStockout(params: {
  stock: number;
  unitsSold: number;
  windowDays: number;
}): StockoutForecast | null {
  const stock = Math.floor(params.stock);
  const windowDays = Math.max(1, Math.floor(params.windowDays));
  const unitsSold = Math.max(0, Math.floor(params.unitsSold));
  if (stock <= 0) return null;

  const posterior = GammaPosterior.fromPrior(
    DEFAULT_GAMMA_PRIOR,
    unitsSold,
    windowDays,
  );
  // CredibleInterval is a readonly [low, high] tuple.
  const [rateLow, rateHigh] = posterior.credibleInterval(0.9);
  const median = posterior.quantile(0.5);

  // High λ → early stockout; low λ → late. Guards against a ~0 rate (Infinity is fine).
  const days = (rate: number) =>
    rate > 0 ? stock / rate : Number.POSITIVE_INFINITY;
  // P(stockout ≤ 30d) = P(30d demand ≥ stock) ≈ P(λ ≥ stock/30).
  const probStockout30d = 1 - posterior.cdf(stock / 30);

  return {
    dailyRateMean: posterior.mean,
    dailyRateLow: rateLow,
    dailyRateHigh: rateHigh,
    daysToStockoutMedian: days(median),
    daysToStockoutEarly: days(rateHigh),
    daysToStockoutLate: days(rateLow),
    probStockout30d,
    unitsSold,
    windowDays,
  };
}
