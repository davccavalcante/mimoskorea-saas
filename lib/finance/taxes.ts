/**
 * Rudimentary Simples Nacional 2026 simulator — Annex I (commerce).
 *
 * Brackets per the current table. Simplified calculation: applies the
 * effective rate of the bracket the 12-month accumulated gross revenue
 * falls into.
 *
 * Warning: approximate simulation. The real calculation involves the R
 * factor, deductible portion, ICMS-ST, and per-municipality ISS. For
 * definitive use, an accountant.
 */

export interface SimplesBracket {
  tier: number;
  max_revenue_brl: number;
  rate_pct: number;
  deduction_brl: number;
}

export const SIMPLES_ANNEX_I: SimplesBracket[] = [
  {
    tier: 1,
    max_revenue_brl: 180_000,
    rate_pct: 4.0,
    deduction_brl: 0,
  },
  {
    tier: 2,
    max_revenue_brl: 360_000,
    rate_pct: 7.3,
    deduction_brl: 5_940,
  },
  {
    tier: 3,
    max_revenue_brl: 720_000,
    rate_pct: 9.5,
    deduction_brl: 13_860,
  },
  {
    tier: 4,
    max_revenue_brl: 1_800_000,
    rate_pct: 10.7,
    deduction_brl: 22_500,
  },
  {
    tier: 5,
    max_revenue_brl: 3_600_000,
    rate_pct: 14.3,
    deduction_brl: 87_300,
  },
  {
    tier: 6,
    max_revenue_brl: 4_800_000,
    rate_pct: 19.0,
    deduction_brl: 378_000,
  },
];

export interface SimulateInput {
  gross_revenue_12m_brl: number;
  period_revenue_brl: number;
}

export interface SimulateResult {
  bracket: SimplesBracket;
  effective_rate_pct: number;
  period_tax_brl: number;
}

export function simulateSimplesAnnexI({
  gross_revenue_12m_brl,
  period_revenue_brl,
}: SimulateInput): SimulateResult {
  const bracket =
    SIMPLES_ANNEX_I.find((b) => gross_revenue_12m_brl <= b.max_revenue_brl) ??
    SIMPLES_ANNEX_I[SIMPLES_ANNEX_I.length - 1]!;
  const effectiveRate =
    gross_revenue_12m_brl > 0
      ? ((gross_revenue_12m_brl * (bracket.rate_pct / 100) -
          bracket.deduction_brl) /
          gross_revenue_12m_brl) *
        100
      : bracket.rate_pct;
  const finalRate = Math.max(0, effectiveRate);
  return {
    bracket,
    effective_rate_pct: finalRate,
    period_tax_brl: (period_revenue_brl * finalRate) / 100,
  };
}
