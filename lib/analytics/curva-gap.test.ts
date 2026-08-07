import { describe, expect, it } from "vitest";
import { computeCurvaGap } from "./curva-gap";

/**
 * Regression for the join artifact discovered on 2026-07-24: the Woo SKUs
 * (custom slugs) shared no key with the Linx codes (integers), so the
 * cross-reference marked 100% of curve A as "invisible" (a false number,
 * violating #4). The `mappable` invariant closes that hole: without SKU
 * correspondence, the result must not be treated as reliable and the rows
 * are not materialized.
 */

type P = Parameters<typeof computeCurvaGap>[0][number];

function produto(over: Partial<P> & Pick<P, "cod_produto">): P {
  return {
    cod_produto: over.cod_produto,
    nome: over.nome ?? `PRODUTO ${over.cod_produto}`,
    desc_marca: over.desc_marca ?? "GERAL",
    desc_setor: over.desc_setor ?? "GERAL",
    curva: over.curva ?? "A",
    desativado: over.desativado ?? "N",
  };
}

describe("computeCurvaGap", () => {
  it("non-viable join: Woo SKUs do not match Linx codes → mappable false, no number", () => {
    // Reproduces the real scenario: Woo uses slugs, Linx uses integers. Zero overlap.
    const products = [
      produto({ cod_produto: "4" }),
      produto({ cod_produto: "5" }),
      produto({ cod_produto: "7" }),
    ];
    const wooSkus = new Set([
      "CAF-CNT-LT-GEL-230",
      "REF-MLK-LT-250",
      "BSC-PPR-LT-47G",
    ]);

    const r = computeCurvaGap(products, wooSkus, true);

    expect(r.woo_available).toBe(true);
    expect(r.mappable).toBe(false);
    expect(r.matched_sku_count).toBe(0);
    expect(r.woo_sku_count).toBe(3);
    expect(r.total_curva_a).toBe(3);
    // Does not materialize rows when the join is an artifact (useless payload + misleading).
    expect(r.rows).toHaveLength(0);
  });

  it("viable join: some SKUs match → mappable true, real invisibles + rows", () => {
    const products = [
      produto({ cod_produto: "4", desc_marca: "ZETA" }), // curve A, not published → invisible
      produto({ cod_produto: "5", desc_marca: "ALFA" }), // curva A, publicado
      produto({ cod_produto: "7", curva: "C" }), // fora da curva A
    ];
    const wooSkus = new Set(["5"]); // only code 5 is on Woo

    const r = computeCurvaGap(products, wooSkus, true);

    expect(r.mappable).toBe(true);
    expect(r.matched_sku_count).toBe(1);
    expect(r.total_curva_a).toBe(2); // cods 4 e 5
    expect(r.invisible_count).toBe(1); // only code 4
    expect(r.visible_count).toBe(1); // o 5
    expect(r.invisible_pct).toBeCloseTo(50, 5);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]?.cod_produto).toBe("4");
  });

  it("Woo unavailable: wooOk false → woo_available and mappable false", () => {
    const products = [produto({ cod_produto: "4" })];
    const r = computeCurvaGap(products, new Set(), false);
    expect(r.woo_available).toBe(false);
    expect(r.mappable).toBe(false);
    expect(r.rows).toHaveLength(0);
  });

  it("all champions published: invisible 0, visible = total, no rows", () => {
    const products = [
      produto({ cod_produto: "4" }),
      produto({ cod_produto: "5" }),
    ];
    const wooSkus = new Set(["4", "5"]);
    const r = computeCurvaGap(products, wooSkus, true);
    expect(r.mappable).toBe(true);
    expect(r.invisible_count).toBe(0);
    expect(r.visible_count).toBe(2);
    expect(r.rows).toHaveLength(0);
  });

  it("a deactivated curve-A item does not count as a champion", () => {
    const products = [
      produto({ cod_produto: "4" }),
      produto({ cod_produto: "5", desativado: "S" }), // desativado
    ];
    const wooSkus = new Set(["4"]); // makes the join viable
    const r = computeCurvaGap(products, wooSkus, true);
    expect(r.total_curva_a).toBe(1); // only code 4
    expect(r.invisible_count).toBe(0);
  });
});
