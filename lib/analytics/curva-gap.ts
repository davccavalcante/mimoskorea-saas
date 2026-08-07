import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import type { LinxProduto } from "@/lib/integrations/linx/types";
import { listAllProductSkus } from "@/lib/integrations/wordpress/client";

/**
 * "Physical-store champions invisible online" — the highest-ROI insight,
 * derivable from data already on disk: crosses the Linx catalog's ABC
 * classification (`curva`) with the SKUs published on WooCommerce.
 *
 * Curve A = high turnover in the operation (ERP/physical store). If a
 * curve-A item is **not** published online, that is revenue left on the
 * table — the list that "pays for the SaaS".
 */

export interface CurvaGapRow {
  cod_produto: string;
  nome: string;
  marca: string;
  setor: string;
  curva: string;
}

export interface CurvaGapResult {
  /** Did Woo answer? If false, the cross-reference is not reliable. */
  woo_available: boolean;
  /**
   * Is the join viable? Only `true` if at least one Woo SKU matches a Linx
   * product code. When `false`, the Woo SKUs and the Linx codes share no
   * key space (e.g. Woo uses its own slugs like `CAF-CNT-LT-GEL-230`; Linx
   * uses integer codes) and the "invisible" count would be an artifact
   * (100% false), not an insight. In that case the UI declares the mapping
   * gap instead of showing an invented number (#4).
   */
  mappable: boolean;
  /** Non-empty SKUs found in the Woo storefront. */
  woo_sku_count: number;
  /** Woo SKUs that matched some Linx `cod_produto` (measures the join). */
  matched_sku_count: number;
  total_curva_a: number;
  /** Curve-A items absent from the Woo storefront. Reliable only when `mappable`. */
  invisible_count: number;
  /** Curve-A items already published on Woo. Reliable only when `mappable`. */
  visible_count: number;
  /** % of champions invisible online. Reliable only when `mappable`. */
  invisible_pct: number;
  /** Invisible rows (sorted by brand, then name). Empty if not mappable. */
  rows: CurvaGapRow[];
}

/** Linx product fields the cross-reference consumes (testable subset). */
type CurvaGapProduct = Pick<
  LinxProduto,
  "cod_produto" | "nome" | "desc_marca" | "desc_setor" | "curva" | "desativado"
>;

/**
 * Pure core of the cross-reference (testable without fs/network). Takes the
 * Linx catalog, the set of SKUs published on Woo, and whether Woo answered;
 * returns the result with the join-viability signal (`mappable`).
 */
export function computeCurvaGap(
  products: CurvaGapProduct[],
  wooSkus: Set<string>,
  wooOk: boolean,
): CurvaGapResult {
  // Join viability: how many Woo SKUs match some Linx product code (the
  // whole universe, not only curve A). If zero, the keys do not speak to
  // each other and the cross-reference cannot be done honestly.
  const allCodes = new Set(products.map((p) => p.cod_produto));
  let matched = 0;
  for (const sku of wooSkus) if (allCodes.has(sku)) matched += 1;
  const mappable = wooOk && matched > 0;

  const curvaA = products.filter(
    (p) => (p.curva ?? "").toUpperCase() === "A" && p.desativado !== "S",
  );
  const invisible = curvaA.filter((p) => !wooSkus.has(p.cod_produto));

  // Only materializes the rows when the join is reliable — otherwise they
  // would be every curve-A item (an artifact) and a useless multi-thousand-row payload.
  const rows: CurvaGapRow[] = mappable
    ? invisible
        .map((p) => ({
          cod_produto: p.cod_produto,
          nome: p.nome,
          marca: p.desc_marca,
          setor: p.desc_setor,
          curva: p.curva,
        }))
        .sort(
          (a, b) =>
            a.marca.localeCompare(b.marca, "pt-BR") ||
            a.nome.localeCompare(b.nome, "pt-BR"),
        )
    : [];

  return {
    woo_available: wooOk,
    mappable,
    woo_sku_count: wooSkus.size,
    matched_sku_count: matched,
    total_curva_a: curvaA.length,
    invisible_count: invisible.length,
    visible_count: curvaA.length - invisible.length,
    invisible_pct:
      curvaA.length > 0 ? (invisible.length / curvaA.length) * 100 : 0,
    rows,
  };
}

export async function findCurvaAGaps(): Promise<CurvaGapResult> {
  const [products, woo] = await Promise.all([
    loadProductsSnapshot(),
    listAllProductSkus()
      .then((skus) => ({ ok: true as const, set: new Set(skus) }))
      .catch(() => ({ ok: false as const, set: new Set<string>() })),
  ]);

  return computeCurvaGap(products, woo.set, woo.ok);
}
