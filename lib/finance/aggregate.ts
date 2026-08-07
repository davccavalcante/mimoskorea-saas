import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listOrders as wooListOrders } from "@/lib/integrations/wordpress/client";
import {
  integrationsFileSchema,
  type PhysicalStoreEntry,
  physicalStoresMonthFileSchema,
} from "@/lib/state/types";
import { readYaml, readYamlSafe } from "@/lib/state/yaml";
import { estimateChannelFee } from "./commissions";

/**
 * Cross-channel financial aggregation: online sales (Woo + ML) + physical
 * stores (manual via YAML). Amazon and Shopee have no financial ingestion
 * yet; their status below is DERIVED from the live `integrations.yaml`
 * (constitution #4: no hard-coded/false status).
 *
 * Output: a list of normalized "cash flow entries" + totals.
 */

export interface CashFlowEntry {
  channel: string;
  date: string;
  description: string;
  gross_brl: number;
  fee_brl: number;
  net_brl: number;
}

export interface FinanceAggregate {
  range: { from: string; to: string };
  entries: CashFlowEntry[];
  totals: {
    gross_brl: number;
    fee_brl: number;
    net_brl: number;
    by_channel: Record<string, { gross: number; net: number; orders: number }>;
  };
  channels: { channel: string; ok: boolean; error?: string }[];
}

export async function aggregateFinance(opts: {
  since: Date;
}): Promise<FinanceAggregate> {
  const sinceIso = opts.since.toISOString();
  const today = new Date();
  const yyyymm = today.toISOString().slice(0, 7);

  const [wooRes, mlRes, physicalCurrent, physicalLast, integrationsRes] =
    await Promise.allSettled([
      wooListOrders({ after: sinceIso, perPage: 100 }),
      mlListOrders({ since: sinceIso, limit: 50 }),
      readYaml(`physical-stores/${yyyymm}.yaml`, physicalStoresMonthFileSchema),
      readYaml(
        `physical-stores/${prevMonth(yyyymm)}.yaml`,
        physicalStoresMonthFileSchema,
      ),
      readYamlSafe("integrations.yaml", integrationsFileSchema),
    ]);

  const entries: CashFlowEntry[] = [];
  const channels: { channel: string; ok: boolean; error?: string }[] = [];

  if (wooRes.status === "fulfilled") {
    channels.push({ channel: "woocommerce", ok: true });
    for (const o of wooRes.value) {
      const gross = Number(o.total ?? "0");
      const fee = estimateChannelFee("woocommerce", gross);
      entries.push({
        channel: "woocommerce",
        date: o.date_created,
        description: `Pedido #${o.number}`,
        gross_brl: gross,
        fee_brl: fee,
        net_brl: gross - fee,
      });
    }
  } else {
    channels.push({
      channel: "woocommerce",
      ok: false,
      error: wooRes.reason instanceof Error ? wooRes.reason.message : "erro",
    });
  }

  if (mlRes.status === "fulfilled") {
    channels.push({ channel: "mercadolivre", ok: true });
    for (const o of mlRes.value) {
      const gross = Number(o.total_amount ?? 0);
      const fee = estimateChannelFee("mercadolivre", gross);
      entries.push({
        channel: "mercadolivre",
        date: o.date_created,
        description: `Pedido #${o.id}`,
        gross_brl: gross,
        fee_brl: fee,
        net_brl: gross - fee,
      });
    }
  } else {
    channels.push({
      channel: "mercadolivre",
      ok: false,
      error: mlRes.reason instanceof Error ? mlRes.reason.message : "erro",
    });
  }

  // Amazon and Shopee: no financial ingestion wired yet. Report the REAL
  // persisted channel state instead of a hard-coded claim.
  const integrations =
    integrationsRes.status === "fulfilled" ? integrationsRes.value : null;
  for (const ch of ["amazon", "shopee"] as const) {
    const persisted = integrations?.[ch];
    channels.push({
      channel: ch,
      ok: false,
      error:
        persisted?.last_error ??
        (persisted?.status === "connected"
          ? "canal conectado, sem ingestão financeira"
          : "canal não conectado"),
    });
  }

  // Physical stores — sum of the YAML entries for the current + previous month.
  const physicalEntries: PhysicalStoreEntry[] = [];
  if (physicalCurrent.status === "fulfilled" && physicalCurrent.value) {
    physicalEntries.push(...physicalCurrent.value.entries);
  }
  if (physicalLast.status === "fulfilled" && physicalLast.value) {
    physicalEntries.push(...physicalLast.value.entries);
  }
  for (const pe of physicalEntries) {
    const peDate = new Date(pe.date);
    if (peDate < opts.since) continue;
    entries.push({
      channel: `loja:${pe.store}`,
      date: pe.date,
      description: `${pe.orders_count} venda(s) · ${pe.store}`,
      gross_brl: pe.revenue_brl,
      fee_brl: 0,
      net_brl: pe.revenue_brl,
    });
  }

  // Totals.
  const byChannel: FinanceAggregate["totals"]["by_channel"] = {};
  let gross = 0;
  let fee = 0;
  let net = 0;
  for (const e of entries) {
    gross += e.gross_brl;
    fee += e.fee_brl;
    net += e.net_brl;
    const acc = byChannel[e.channel] ?? { gross: 0, net: 0, orders: 0 };
    byChannel[e.channel] = acc;
    acc.gross += e.gross_brl;
    acc.net += e.net_brl;
    acc.orders += 1;
  }

  return {
    range: { from: sinceIso, to: today.toISOString() },
    entries,
    totals: {
      gross_brl: round2(gross),
      fee_brl: round2(fee),
      net_brl: round2(net),
      by_channel: Object.fromEntries(
        Object.entries(byChannel).map(([k, v]) => [
          k,
          { gross: round2(v.gross), net: round2(v.net), orders: v.orders },
        ]),
      ),
    },
    channels,
  };
}

function prevMonth(yyyymm: string): string {
  const [y, m] = yyyymm.split("-").map(Number);
  const prev = new Date(Date.UTC(y!, m! - 2, 1));
  return prev.toISOString().slice(0, 7);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
