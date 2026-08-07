/**
 * A/B test of proportions (CTR) — two-proportion z-test, two-tailed.
 *
 * Use: pairwise creative comparison on the `/marketing/creatives` page
 * ("winner by CTR with p-value"). Deterministic and dependency-free; the
 * erf approximation is Abramowitz-Stegun 7.1.26 (max error ~1.5e-7).
 *
 * Statistical honesty: degenerate samples (zero impressions, or identical
 * CTRs with a 0/1 pool) return null — the caller does NOT show a verdict.
 */

export interface AbSample {
  /** Successes (clicks). */
  readonly clicks: number;
  /** Trials (impressions). */
  readonly impressions: number;
}

export interface AbResult {
  readonly ctrA: number;
  readonly ctrB: number;
  readonly zScore: number;
  /** Two-tailed p-value. */
  readonly pValue: number;
  /** Significant at 95% (p < 0.05). */
  readonly significant: boolean;
  /** Winning side when significant; null otherwise. */
  readonly winner: "a" | "b" | null;
}

/** erf via Abramowitz-Stegun 7.1.26. */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

/** Standard normal CDF. */
function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/**
 * Compares the CTR of A vs B. Returns null when the sample does not allow a
 * test (zero impressions on either side, or null pooled variance).
 */
export function compareCtr(a: AbSample, b: AbSample): AbResult | null {
  const nA = Math.floor(a.impressions);
  const nB = Math.floor(b.impressions);
  const xA = Math.min(Math.floor(a.clicks), nA);
  const xB = Math.min(Math.floor(b.clicks), nB);
  if (nA <= 0 || nB <= 0) return null;

  const pA = xA / nA;
  const pB = xB / nB;
  const pooled = (xA + xB) / (nA + nB);
  const variance = pooled * (1 - pooled) * (1 / nA + 1 / nB);
  if (variance <= 0) return null;

  const z = (pA - pB) / Math.sqrt(variance);
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));
  const significant = pValue < 0.05;

  return {
    ctrA: pA,
    ctrB: pB,
    zScore: z,
    pValue,
    significant,
    winner: significant ? (pA > pB ? "a" : "b") : null,
  };
}
