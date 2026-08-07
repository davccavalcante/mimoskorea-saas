import { describe, expect, it } from "vitest";

import { SIMPLES_ANNEX_I, simulateSimplesAnnexI } from "./taxes";

describe("simulateSimplesAnnexI", () => {
  it("Bracket 1 (<180k) uses the 4% nominal rate (deductible portion 0)", () => {
    const r = simulateSimplesAnnexI({
      gross_revenue_12m_brl: 120_000,
      period_revenue_brl: 10_000,
    });
    expect(r.bracket.tier).toBe(1);
    expect(r.effective_rate_pct).toBeCloseTo(4, 5);
    expect(r.period_tax_brl).toBeCloseTo(400, 5); // 10_000 × 4%
  });

  it("bracket 1 limit is inclusive (180k → bracket 1)", () => {
    const r = simulateSimplesAnnexI({
      gross_revenue_12m_brl: 180_000,
      period_revenue_brl: 0,
    });
    expect(r.bracket.tier).toBe(1);
  });

  it("Bracket 2 applies the effective rate with the deductible portion", () => {
    // (360000×0.073 − 5940)/360000 = (26280−5940)/360000 = 5.65%
    const r = simulateSimplesAnnexI({
      gross_revenue_12m_brl: 360_000,
      period_revenue_brl: 30_000,
    });
    expect(r.bracket.tier).toBe(2);
    expect(r.effective_rate_pct).toBeCloseTo(5.65, 2);
    expect(r.period_tax_brl).toBeCloseTo(30_000 * 0.0565, 1);
  });

  it("12m revenue = 0 falls into bracket 1 nominal rate and 0 tax", () => {
    const r = simulateSimplesAnnexI({
      gross_revenue_12m_brl: 0,
      period_revenue_brl: 0,
    });
    expect(r.bracket.tier).toBe(1);
    expect(r.effective_rate_pct).toBeCloseTo(4, 5);
    expect(r.period_tax_brl).toBe(0);
  });

  it("above the Simples ceiling uses the last bracket", () => {
    const r = simulateSimplesAnnexI({
      gross_revenue_12m_brl: 10_000_000,
      period_revenue_brl: 100_000,
    });
    expect(r.bracket.tier).toBe(6);
    expect(r.bracket).toBe(SIMPLES_ANNEX_I[SIMPLES_ANNEX_I.length - 1]);
  });

  it("the effective rate is never negative", () => {
    const r = simulateSimplesAnnexI({
      gross_revenue_12m_brl: 181_000,
      period_revenue_brl: 5_000,
    });
    expect(r.effective_rate_pct).toBeGreaterThanOrEqual(0);
  });
});
