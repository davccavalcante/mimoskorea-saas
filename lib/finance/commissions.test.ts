import { describe, expect, it } from "vitest";

import { COMMISSION_TABLE, estimateChannelFee } from "./commissions";

describe("estimateChannelFee", () => {
  it("Mercado Livre < R$79 aplica 12% + R$6 fixo", () => {
    // 50 x 12% = 6 variable + 6 fixed = 12
    expect(estimateChannelFee("mercadolivre", 50)).toBeCloseTo(12, 5);
  });

  it("Mercado Livre >= R$79 applies only 12% (no fixed fee)", () => {
    // 100 × 12% = 12, sem fixo
    expect(estimateChannelFee("mercadolivre", 100)).toBeCloseTo(12, 5);
  });

  it("Mercado Livre at exactly R$79 charges no fixed fee (inclusive limit)", () => {
    expect(estimateChannelFee("mercadolivre", 79)).toBeCloseTo(79 * 0.12, 5);
  });

  it("Amazon aplica 12% sem fixo", () => {
    expect(estimateChannelFee("amazon", 200)).toBeCloseTo(24, 5);
  });

  it("Shopee aplica 14%", () => {
    expect(estimateChannelFee("shopee", 100)).toBeCloseTo(14, 5);
  });

  it("WooCommerce aplica 3.99% + R$0,49", () => {
    // 100 × 3.99% = 3.99 + 0.49 = 4.48
    expect(estimateChannelFee("woocommerce", 100)).toBeCloseTo(4.48, 5);
  });

  it("unknown channel returns 0 (no invented fee)", () => {
    expect(estimateChannelFee("inexistente", 1000)).toBe(0);
  });

  it("gross 0 returns 0 (or only the fixed fee where applicable)", () => {
    // Woo com gross 0: 0% + R$0,49 fixo
    expect(estimateChannelFee("woocommerce", 0)).toBeCloseTo(0.49, 5);
    // ML with gross 0 (< 79): 0 variable + 6 fixed
    expect(estimateChannelFee("mercadolivre", 0)).toBeCloseTo(6, 5);
  });

  it("tabela cobre os 4 canais esperados", () => {
    const channels = COMMISSION_TABLE.map((c) => c.channel).sort();
    expect(channels).toEqual([
      "amazon",
      "mercadolivre",
      "shopee",
      "woocommerce",
    ]);
  });
});
