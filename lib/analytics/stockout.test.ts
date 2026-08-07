import { describe, expect, it } from "vitest";
import { forecastStockout } from "./stockout";

describe("forecastStockout", () => {
  it("high-turnover SKU: stockout near and likely", () => {
    // 90 units in 30 days (~3/day), stock 15 -> stockout in ~5 days.
    const f = forecastStockout({ stock: 15, unitsSold: 90, windowDays: 30 })!;
    expect(f.dailyRateMean).toBeGreaterThan(2.5);
    expect(f.dailyRateMean).toBeLessThan(3.5);
    expect(f.daysToStockoutMedian).toBeGreaterThan(3);
    expect(f.daysToStockoutMedian).toBeLessThan(8);
    expect(f.probStockout30d).toBeGreaterThan(0.99);
    // Ordem do intervalo: early ≤ mediana ≤ late.
    expect(f.daysToStockoutEarly).toBeLessThanOrEqual(f.daysToStockoutMedian);
    expect(f.daysToStockoutLate).toBeGreaterThanOrEqual(f.daysToStockoutMedian);
  });

  it("idle SKU: stockout far and unlikely, wide interval", () => {
    // 1 unit in 90 days, stock 50.
    const f = forecastStockout({ stock: 50, unitsSold: 1, windowDays: 90 })!;
    expect(f.probStockout30d).toBeLessThan(0.05);
    expect(f.daysToStockoutMedian).toBeGreaterThan(365);
    // Small sample → honest uncertainty (large late/early ratio).
    expect(f.daysToStockoutLate / f.daysToStockoutEarly).toBeGreaterThan(3);
  });

  it("sem estoque → null (entrada degenerada)", () => {
    expect(
      forecastStockout({ stock: 0, unitsSold: 10, windowDays: 30 }),
    ).toBeNull();
  });

  it("zero sales → the prior dominates, stockout unlikely", () => {
    const f = forecastStockout({ stock: 20, unitsSold: 0, windowDays: 90 })!;
    expect(f.probStockout30d).toBeLessThan(0.1);
  });
});
