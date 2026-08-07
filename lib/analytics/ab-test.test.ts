import { describe, expect, it } from "vitest";
import { compareCtr } from "./ab-test";

describe("compareCtr", () => {
  it("clear difference with a large sample: significant, correct winner", () => {
    // A: 5% CTR (500/10000), B: 3% CTR (300/10000) → z ≈ 7.1, p ≈ 0.
    const r = compareCtr(
      { clicks: 500, impressions: 10_000 },
      { clicks: 300, impressions: 10_000 },
    )!;
    expect(r.significant).toBe(true);
    expect(r.winner).toBe("a");
    expect(r.pValue).toBeLessThan(0.001);
    expect(r.zScore).toBeGreaterThan(6);
  });

  it("small sample with the same apparent proportion: not significant", () => {
    // A: 2/100 vs B: 1/100 → difference within the noise.
    const r = compareCtr(
      { clicks: 2, impressions: 100 },
      { clicks: 1, impressions: 100 },
    )!;
    expect(r.significant).toBe(false);
    expect(r.winner).toBeNull();
    expect(r.pValue).toBeGreaterThan(0.05);
  });

  it("known reference value: 10/100 vs 20/100 → p ≈ 0.0479", () => {
    // Classic textbook case: z ≈ -1.98, two-tailed p ≈ 0.048.
    const r = compareCtr(
      { clicks: 10, impressions: 100 },
      { clicks: 20, impressions: 100 },
    )!;
    expect(r.zScore).toBeCloseTo(-1.98, 1);
    expect(r.pValue).toBeGreaterThan(0.04);
    expect(r.pValue).toBeLessThan(0.06);
    expect(r.winner).toBe(r.significant ? "b" : null);
  });

  it("amostras degeneradas retornam null", () => {
    expect(
      compareCtr(
        { clicks: 0, impressions: 0 },
        { clicks: 5, impressions: 100 },
      ),
    ).toBeNull();
    // pooled 0 (no clicks on either side) → null variance.
    expect(
      compareCtr(
        { clicks: 0, impressions: 100 },
        { clicks: 0, impressions: 100 },
      ),
    ).toBeNull();
  });

  it("symmetry: swapping A and B flips the z sign and the winner", () => {
    const ab = compareCtr(
      { clicks: 500, impressions: 10_000 },
      { clicks: 300, impressions: 10_000 },
    )!;
    const ba = compareCtr(
      { clicks: 300, impressions: 10_000 },
      { clicks: 500, impressions: 10_000 },
    )!;
    expect(ab.zScore).toBeCloseTo(-ba.zScore, 10);
    expect(ab.winner).toBe("a");
    expect(ba.winner).toBe("b");
  });
});
