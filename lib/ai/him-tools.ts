import { type FunctionDeclaration, Type } from "@google/genai";
import { type CostEvent, createForecaster } from "@takk/tokenforecast";
import { readDailyCostUsd } from "@/lib/ai/governance/cost";
import {
  bucketDailyTotals,
  detectDailyChangepoints,
} from "@/lib/analytics/changepoint";
import { forecastStockout } from "@/lib/analytics/stockout";
import { aggregateFinance } from "@/lib/finance/aggregate";
import { persistedHealth } from "@/lib/integrations/_resilience";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";
import {
  listAllCampaigns,
  totalsAcross,
  totalsByChannel,
} from "@/lib/integrations/marketing/aggregate";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import {
  listOrders as wooListOrders,
  listProducts as wooListProducts,
} from "@/lib/integrations/wordpress/client";
import { readIntegrations } from "@/lib/state/cache";

/**
 * Tools HIM can call to read the MKD system.
 *
 * Each tool has two sides:
 *  - declaration: the schema sent to Gemini (function calling).
 *  - execute: the server-side implementation.
 *
 * The executes call the real clients (WooCommerce, Linx, Meta, Google Ads,
 * and the persisted YAML state); the `awaiting()` helper remains only for
 * channels still gated by external credentials so HIM can report honestly.
 */

export interface HimToolResult {
  ok: boolean;
  awaitingIntegration?: boolean;
  /** Related provider when an integration is missing. */
  provider?: string;
  /** Data returned when ok=true. */
  data?: Record<string, unknown>;
  /** Telegraphic error message. */
  error?: string;
}

interface HimTool {
  declaration: FunctionDeclaration;
  execute: (args: Record<string, unknown>) => Promise<HimToolResult>;
}

const awaiting = (provider: string): HimToolResult => ({
  ok: false,
  awaitingIntegration: true,
  provider,
});

const TOOLS: Record<string, HimTool> = {
  // ---------------------------------------------------------------------------
  // Catalog (Linx, WooCommerce)
  // ---------------------------------------------------------------------------
  "catalog.summary": {
    declaration: {
      name: "catalog_summary",
      description:
        "Retorna um resumo do catálogo Linx: total de SKUs, ativos, inativos, top setores e marcas.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    execute: async () => {
      try {
        const products = await loadProductsSnapshot();
        const active = products.filter((p) => p.desativado !== "S").length;
        const bySetor = topBy(products, (p) => p.desc_setor || "—", 5);
        const byMarca = topBy(products, (p) => p.desc_marca || "—", 5);
        return {
          ok: true,
          data: {
            total: products.length,
            active,
            inactive: products.length - active,
            top_setores: bySetor,
            top_marcas: byMarca,
            source: "linx-products snapshot",
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "catalog.list_products": {
    declaration: {
      name: "catalog_list_products",
      description:
        "Lista produtos do catálogo Linx. Busca por nome, SKU ou referência.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: {
            type: Type.STRING,
            description: "Termo de busca (nome, SKU ou referência).",
          },
          limit: {
            type: Type.NUMBER,
            description: "Máximo de itens (padrão 10, máx 50).",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const query = String(args.query ?? "")
          .toLowerCase()
          .trim();
        const limit = Math.min(50, Math.max(1, Number(args.limit ?? 10) || 10));
        const products = await loadProductsSnapshot();
        const filtered = query
          ? products.filter((p) => {
              const hay =
                `${p.cod_produto} ${p.nome} ${p.referencia ?? ""}`.toLowerCase();
              return hay.includes(query);
            })
          : products;
        return {
          ok: true,
          data: {
            count: filtered.length,
            items: filtered.slice(0, limit).map((p) => ({
              sku: p.cod_produto,
              name: p.nome,
              setor: p.desc_setor,
              marca: p.desc_marca,
              ativo: p.desativado !== "S",
            })),
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },

  // ---------------------------------------------------------------------------
  // Sales (WooCommerce)
  // ---------------------------------------------------------------------------
  "sales.summary": {
    declaration: {
      name: "sales_summary",
      description:
        "Resumo de vendas no período: pedidos, GMV, ticket médio, por canal (WooCommerce, Mercado Livre).",
      parameters: {
        type: Type.OBJECT,
        properties: {
          range: {
            type: Type.STRING,
            description: "Período: '7d' | '30d'. Padrão: '30d'.",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const range = String(args.range ?? "30d");
        const days = range === "7d" ? 7 : 30;
        const since = new Date(Date.now() - days * 86_400_000).toISOString();
        const [woo, ml] = await Promise.all([
          wooListOrders({ after: since, perPage: 100 }).catch(() => null),
          mlListOrders({ since, limit: 50 }).catch(() => null),
        ]);

        const wooGmv = woo
          ? woo.reduce((sum, o) => sum + Number(o.total ?? "0"), 0)
          : null;
        const mlGmv = ml
          ? ml.reduce((sum, o) => sum + Number(o.total_amount ?? 0), 0)
          : null;

        return {
          ok: true,
          data: {
            range,
            channels: {
              woocommerce: woo
                ? { orders: woo.length, gmv_brl: round2(wooGmv ?? 0) }
                : { error: "integração indisponível" },
              mercadolivre: ml
                ? { orders: ml.length, gmv_brl: round2(mlGmv ?? 0) }
                : { error: "integração indisponível" },
            },
            total_gmv_brl: round2((wooGmv ?? 0) + (mlGmv ?? 0)),
            total_orders: (woo?.length ?? 0) + (ml?.length ?? 0),
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "sales.pipeline": {
    declaration: {
      name: "sales_pipeline",
      description:
        "Contagem de pedidos por estágio (pending, processing, completed, cancelled) agregando WooCommerce.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    execute: async () => {
      try {
        const orders = await wooListOrders({ perPage: 100 });
        const buckets: Record<string, number> = {};
        for (const o of orders) {
          buckets[o.status] = (buckets[o.status] ?? 0) + 1;
        }
        return {
          ok: true,
          data: {
            source: "woocommerce",
            total: orders.length,
            by_status: buckets,
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },

  // ---------------------------------------------------------------------------
  // Marketing (Meta Ads, Google Ads)
  // ---------------------------------------------------------------------------
  "marketing.campaign_performance": {
    declaration: {
      name: "marketing_campaign_performance",
      description:
        "Performance cross-canal últimos 7d: spend, revenue, ROAS, CTR, conversões. Agrega Meta, Google, TikTok e X. Indica canais indisponíveis.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          channel: {
            type: Type.STRING,
            description:
              "Filtrar por canal específico ('meta'|'google'|'tiktok'|'x') ou 'all' (padrão).",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const wanted = String(args.channel ?? "all");
        const results = await listAllCampaigns();
        const filtered =
          wanted === "all"
            ? results
            : results.filter((r) => r.channel === wanted);
        const totals = totalsAcross(filtered);
        const byChannel = totalsByChannel(filtered);
        return {
          ok: true,
          data: {
            range: "last_7d",
            totals: {
              campaigns: totals.campaigns,
              spend_brl: round2(totals.spend),
              revenue_brl: round2(totals.revenue),
              roas: totals.roas !== null ? round2(totals.roas) : null,
              ctr_pct: totals.ctr !== null ? round2(totals.ctr) : null,
              conversions: totals.conversions,
            },
            channels: byChannel.map((c) => ({
              channel: c.channel,
              ok: filtered.find((r) => r.channel === c.channel)?.ok ?? false,
              campaigns: c.campaigns,
              spend_brl: round2(c.spend),
              revenue_brl: round2(c.revenue),
              roas: c.roas !== null ? round2(c.roas) : null,
              ctr_pct: c.ctr !== null ? round2(c.ctr) : null,
            })),
            unavailable: filtered
              .filter((r) => !r.ok)
              .map((r) => ({ channel: r.channel, error: r.error })),
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },

  // ---------------------------------------------------------------------------
  // Financeiro
  // ---------------------------------------------------------------------------
  "finance.summary": {
    declaration: {
      name: "finance_summary",
      description:
        "Resumo financeiro do período: receita bruta, fees estimados, receita líquida, breakdown por canal (Woo + ML + lojas físicas YAML).",
      parameters: {
        type: Type.OBJECT,
        properties: {
          range: {
            type: Type.STRING,
            description: "'7d' | '30d' (padrão '30d').",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const range = String(args.range ?? "30d");
        const days = range === "7d" ? 7 : 30;
        const since = new Date(Date.now() - days * 86_400_000);
        const fin = await aggregateFinance({ since });
        return {
          ok: true,
          data: {
            range,
            entries_count: fin.entries.length,
            gross_brl: fin.totals.gross_brl,
            fee_brl: fin.totals.fee_brl,
            net_brl: fin.totals.net_brl,
            by_channel: fin.totals.by_channel,
            sources: fin.channels,
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },

  // ---------------------------------------------------------------------------
  // Logistics
  // ---------------------------------------------------------------------------
  "logistics.shipments_status": {
    declaration: {
      name: "logistics_shipments_status",
      description:
        "Status agregado de envios cross-canal (WooCommerce + Mercado Livre): pendente, processando, enviado, entregue, cancelado.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    execute: async () => {
      try {
        const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
        const [woo, ml] = await Promise.all([
          wooListOrders({ after: since, perPage: 100 }).catch(() => null),
          mlListOrders({ since, limit: 50 }).catch(() => null),
        ]);
        const buckets: Record<string, number> = {};
        if (woo)
          for (const o of woo) buckets[o.status] = (buckets[o.status] ?? 0) + 1;
        if (ml)
          for (const o of ml)
            buckets[`ml:${o.status}`] = (buckets[`ml:${o.status}`] ?? 0) + 1;
        return {
          ok: true,
          data: {
            range: "30d",
            sources: { woocommerce: woo !== null, mercadolivre: ml !== null },
            by_status: buckets,
            total: (woo?.length ?? 0) + (ml?.length ?? 0),
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },

  "logistics.stockout_forecast": {
    declaration: {
      name: "logistics_stockout_forecast",
      description:
        "Previsão bayesiana de RUPTURA de estoque para um SKU: dias até acabar (com intervalo de credibilidade 90%) e P(ruptura em 30d). Estoque atual do WooCommerce + demanda Woo+ML (90d). Usa @takk/bayespredicts (posterior Gamma).",
      parameters: {
        type: Type.OBJECT,
        properties: {
          sku: {
            type: Type.STRING,
            description: "SKU do produto (igual ao cadastro Woo).",
          },
        },
        required: ["sku"],
      },
    },
    execute: async (args) => {
      try {
        const sku = String(args.sku ?? "").trim();
        if (!sku) return { ok: false, error: "sku obrigatório" };

        const products = await wooListProducts({ sku }).catch(() => null);
        if (!products) return awaiting("woocommerce");
        const product = products.find((p) => p.sku === sku) ?? products[0];
        if (!product)
          return {
            ok: false,
            error: `SKU ${sku} não encontrado no WooCommerce`,
          };
        const stock = product.stock_quantity;
        if (stock === null || stock === undefined) {
          return {
            ok: true,
            data: {
              sku,
              note: "Produto sem controle de estoque no WooCommerce (stock_quantity ausente): previsão de ruptura não aplicável.",
              stock_status: product.stock_status,
            },
          };
        }

        const windowDays = 90;
        const since = new Date(
          Date.now() - windowDays * 86_400_000,
        ).toISOString();
        const [woo, ml] = await Promise.all([
          wooListOrders({ after: since, perPage: 100 }).catch(() => []),
          mlListOrders({ since, limit: 50 }).catch(() => []),
        ]);
        let unitsSold = 0;
        for (const o of woo)
          for (const li of o.line_items)
            if (li.sku === sku) unitsSold += li.quantity;
        for (const o of ml)
          for (const li of o.order_items)
            if (String(li.item.seller_sku ?? "") === sku)
              unitsSold += li.quantity;

        const f = forecastStockout({ stock, unitsSold, windowDays });
        if (!f) {
          return {
            ok: true,
            data: { sku, stock, note: "Estoque zerado: ruptura já ocorreu." },
          };
        }
        return {
          ok: true,
          data: {
            sku,
            stock,
            window_days: f.windowDays,
            units_sold_window: f.unitsSold,
            daily_demand: {
              mean: round2(f.dailyRateMean),
              ci90: [round2(f.dailyRateLow), round2(f.dailyRateHigh)],
            },
            days_to_stockout: {
              median: Number.isFinite(f.daysToStockoutMedian)
                ? Math.round(f.daysToStockoutMedian)
                : null,
              earliest_ci90: Number.isFinite(f.daysToStockoutEarly)
                ? Math.round(f.daysToStockoutEarly)
                : null,
              latest_ci90: Number.isFinite(f.daysToStockoutLate)
                ? Math.round(f.daysToStockoutLate)
                : null,
            },
            prob_stockout_30d_pct: round2(f.probStockout30d * 100),
            note:
              f.unitsSold < 5
                ? "Amostra pequena: intervalo largo; trate como indicativo."
                : "Baseado em vendas reais Woo+ML da janela.",
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },

  // ---------------------------------------------------------------------------
  // Analytics / Operations / System
  // ---------------------------------------------------------------------------
  "analytics.kpis": {
    declaration: {
      name: "analytics_kpis",
      description:
        "KPIs consolidados cross-domínio: GMV bruto/líquido, ticket médio, spend ads, ROAS, SKUs ativos, divergências cadastrais.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          range: {
            type: Type.STRING,
            description: "'7d' | '30d' (padrão '30d').",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const range = String(args.range ?? "30d");
        const days = range === "7d" ? 7 : 30;
        const since = new Date(Date.now() - days * 86_400_000);
        const sinceIso = since.toISOString();
        const [products, fin, campaigns, woo, ml] = await Promise.all([
          loadProductsSnapshot().catch(() => []),
          aggregateFinance({ since }).catch(() => null),
          listAllCampaigns().catch(() => []),
          wooListOrders({ after: sinceIso, perPage: 100 }).catch(() => []),
          mlListOrders({ since: sinceIso, limit: 50 }).catch(() => []),
        ]);
        const adsTotals = totalsAcross(campaigns);
        const totalOrders = woo.length + ml.length;
        const grossRevenue = fin?.totals.gross_brl ?? 0;
        const netRevenue = fin?.totals.net_brl ?? 0;
        const avgTicket = totalOrders > 0 ? grossRevenue / totalOrders : 0;
        const activeSkus = products.filter((p) => p.desativado !== "S").length;
        return {
          ok: true,
          data: {
            range,
            catalog: { total_skus: products.length, active_skus: activeSkus },
            sales: {
              total_orders: totalOrders,
              gross_brl: round2(grossRevenue),
              net_brl: round2(netRevenue),
              fees_brl: round2(fin?.totals.fee_brl ?? 0),
              avg_ticket_brl: round2(avgTicket),
              by_channel: fin?.totals.by_channel ?? {},
            },
            ads: {
              spend_brl: round2(adsTotals.spend),
              revenue_brl: round2(adsTotals.revenue),
              roas: adsTotals.roas !== null ? round2(adsTotals.roas) : null,
              conversions: adsTotals.conversions,
              campaigns_count: adsTotals.campaigns,
            },
            efficiency: {
              ads_revenue_share_pct:
                grossRevenue > 0 && adsTotals.revenue > 0
                  ? round2((adsTotals.revenue / grossRevenue) * 100)
                  : null,
              fee_pct:
                grossRevenue > 0
                  ? round2(((fin?.totals.fee_brl ?? 0) / grossRevenue) * 100)
                  : null,
            },
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "analytics.detect_changepoint": {
    declaration: {
      name: "analytics_detect_changepoint",
      description:
        "Detecta quebras de regime (viradas de patamar) na série diária de GMV (Woo+ML) dos últimos N dias — quando a venda muda de nível de forma sustentada. Usa BOCD bayesiano (@takk/bayeschangepoint).",
      parameters: {
        type: Type.OBJECT,
        properties: {
          days: {
            type: Type.NUMBER,
            description: "Janela em dias (padrão 60, mín 21, máx 180).",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const days = Math.min(180, Math.max(21, Number(args.days ?? 60) || 60));
        const since = new Date(Date.now() - days * 86_400_000).toISOString();
        const [woo, ml] = await Promise.all([
          wooListOrders({ after: since, perPage: 100 }).catch(() => null),
          mlListOrders({ since, limit: 50 }).catch(() => null),
        ]);
        if (!woo && !ml) return awaiting("woocommerce/mercadolivre");
        const events: { date: string; amount: number }[] = [];
        if (woo)
          for (const o of woo)
            events.push({
              date: o.date_created,
              amount: Number(o.total ?? "0"),
            });
        if (ml)
          for (const o of ml)
            events.push({
              date: o.date_created,
              amount: Number(o.total_amount ?? 0),
            });
        const series = bucketDailyTotals(events, days);
        const changepoints = detectDailyChangepoints(series);
        return {
          ok: true,
          data: {
            window_days: days,
            series_points: series.length,
            total_gmv_brl: round2(series.reduce((s, p) => s + p.value, 0)),
            changepoints: changepoints.map((cp) => ({
              date: cp.date,
              gmv_brl: round2(cp.value),
              probability: round2(cp.probability),
            })),
            note:
              changepoints.length === 0
                ? "Nenhuma quebra de regime na janela (série estável ou amostra pequena)."
                : `${changepoints.length} virada(s) de patamar detectada(s).`,
            sources: { woocommerce: woo !== null, mercadolivre: ml !== null },
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "analytics.forecast_ai_cost": {
    declaration: {
      name: "analytics_forecast_ai_cost",
      description:
        "Projeta o gasto FUTURO com IA (NHE/HIM) a partir do ledger de custo diário real, com intervalo de previsão e checagem de estouro de orçamento. Usa @takk/tokenforecast (suavização exponencial + sazonalidade).",
      parameters: {
        type: Type.OBJECT,
        properties: {
          horizon_days: {
            type: Type.NUMBER,
            description: "Dias à frente a projetar (padrão 14, máx 60).",
          },
          monthly_budget_usd: {
            type: Type.NUMBER,
            description:
              "Orçamento para checar estouro (padrão: teto diário × 30).",
          },
        },
      },
    },
    execute: async (args) => {
      try {
        const horizon = Math.min(
          60,
          Math.max(3, Number(args.horizon_days ?? 14) || 14),
        );
        const series = await readDailyCostUsd(30);
        if (series.length < 4) {
          return {
            ok: true,
            data: {
              note: "Histórico de custo de IA insuficiente para projeção (necessário ≥4 dias com gasto).",
              days_with_data: series.length,
              total_spent_usd: round4(series.reduce((s, p) => s + p.usd, 0)),
            },
          };
        }
        const events: CostEvent[] = series.map((p) => ({
          at: Date.parse(`${p.date}T12:00:00Z`),
          provider: "google",
          model: "mixed",
          inputTokens: 0,
          outputTokens: 0,
          cost: p.usd,
        }));
        const forecaster = createForecaster({ granularity: "day" }).add(events);
        const forecast = forecaster.forecast({ horizon });
        const dailyBudget =
          Number(process.env.AI_BUDGET_PER_DAY_USD ?? "15") || 15;
        const monthlyBudget =
          Number(args.monthly_budget_usd ?? dailyBudget * 30) ||
          dailyBudget * 30;
        const budget = forecaster.budget(monthlyBudget, { horizon });
        return {
          ok: true,
          data: {
            horizon_days: horizon,
            days_with_data: series.length,
            total_spent_usd: round4(forecaster.total()),
            method: forecast.method,
            forecast: forecast.points.map((pt) => ({
              date: new Date(pt.at).toISOString().slice(0, 10),
              expected_usd: round4(pt.mean),
              low_usd: round4(pt.lower),
              high_usd: round4(pt.upper),
            })),
            budget_check: {
              budget_usd: round2(monthlyBudget),
              forecasted_spend_usd: round4(budget.forecastedSpend),
              worst_case_usd: round4(budget.worstCaseSpend),
              will_exceed: budget.willExceed,
              utilization_pct: round2(budget.utilization * 100),
            },
          },
        };
      } catch (err) {
        return {
          ok: true,
          data: {
            note:
              err instanceof Error ? err.message : "sem previsão disponível",
          },
        };
      }
    },
  },
  "pricing.suggest": {
    declaration: {
      name: "pricing_suggest",
      description:
        "Sugere preço para um SKU baseado em metadados Linx (setor/marca/coleção) — heurística simples até dados de competição entrarem.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          sku: { type: Type.STRING, description: "cod_produto Linx." },
        },
        required: ["sku"],
      },
    },
    execute: async (args) => {
      try {
        const sku = String(args.sku ?? "");
        if (!sku) return { ok: false, error: "sku obrigatório" };
        const products = await loadProductsSnapshot();
        const product = products.find((p) => p.cod_produto === sku);
        if (!product) return { ok: false, error: `SKU ${sku} não encontrado` };
        // Initial heuristic: anchoring by net weight + a collection premium.
        const peso = Number(product.peso_liquido || "0") || 0.3;
        const base = 49.9 + peso * 30;
        const premium =
          product.desc_colecao && product.desc_colecao !== "GERAL" ? 1.25 : 1;
        const suggested = Math.round(base * premium * 100) / 100;
        return {
          ok: true,
          data: {
            sku,
            name: product.nome,
            suggested_price_brl: suggested,
            rationale: `Heurística peso×30 + base 49.90, premium ${premium}× por coleção. Confirmar com tabela de competição quando houver.`,
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "forecast.demand": {
    declaration: {
      name: "forecast_demand",
      description:
        "Projeta demanda 30/60/90d para um SKU usando média móvel das vendas Woo+ML últimos 90 dias. Devolve placeholder quando dados insuficientes.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          sku: { type: Type.STRING },
          horizon_days: {
            type: Type.NUMBER,
            description: "30 | 60 | 90 (padrão 30).",
          },
        },
        required: ["sku"],
      },
    },
    execute: async (args) => {
      try {
        const sku = String(args.sku ?? "");
        const horizon = Math.min(
          90,
          Math.max(7, Number(args.horizon_days ?? 30) || 30),
        );
        const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
        const [woo, ml] = await Promise.all([
          wooListOrders({ after: since, perPage: 100 }).catch(() => []),
          mlListOrders({ since, limit: 50 }).catch(() => []),
        ]);
        let units = 0;
        for (const o of woo) {
          for (const li of o.line_items)
            if (li.sku === sku) units += li.quantity;
        }
        for (const o of ml) {
          for (const li of o.order_items)
            if (String(li.item.seller_sku ?? "") === sku) units += li.quantity;
        }
        const dailyAvg = units / 90;
        return {
          ok: true,
          data: {
            sku,
            horizon_days: horizon,
            historical_units_90d: units,
            daily_avg: round2(dailyAvg),
            forecast_units: Math.round(dailyAvg * horizon),
            method: "média móvel simples (sem sazonalidade)",
            note:
              units < 10
                ? "amostra pequena: projeção pouco confiável"
                : "amostra suficiente",
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "compare.channels": {
    declaration: {
      name: "compare_channels",
      description:
        "Compara performance entre canais (Woo, ML) num período em uma métrica única.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          metric: {
            type: Type.STRING,
            description: "'gmv' | 'orders' | 'avg_ticket'.",
          },
          range: { type: Type.STRING, description: "'7d' | '30d'." },
        },
      },
    },
    execute: async (args) => {
      try {
        const metric = String(args.metric ?? "gmv");
        const range = String(args.range ?? "30d");
        const days = range === "7d" ? 7 : 30;
        const since = new Date(Date.now() - days * 86_400_000).toISOString();
        const [woo, ml] = await Promise.all([
          wooListOrders({ after: since, perPage: 100 }).catch(() => null),
          mlListOrders({ since, limit: 50 }).catch(() => null),
        ]);
        const wooGmv = woo
          ? woo.reduce((s, o) => s + Number(o.total ?? "0"), 0)
          : null;
        const mlGmv = ml
          ? ml.reduce((s, o) => s + Number(o.total_amount ?? 0), 0)
          : null;
        const value = (orders: number, gmv: number | null) => {
          if (metric === "orders") return orders;
          if (metric === "avg_ticket")
            return orders > 0 && gmv !== null ? gmv / orders : 0;
          return gmv ?? 0;
        };
        return {
          ok: true,
          data: {
            metric,
            range,
            woocommerce: woo
              ? round2(value(woo.length, wooGmv))
              : { error: "indisponível" },
            mercadolivre: ml
              ? round2(value(ml.length, mlGmv))
              : { error: "indisponível" },
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
  "system.integrations_status": {
    declaration: {
      name: "system_integrations_status",
      description:
        "Lista o status atual de cada integração do MKD lendo data/state/integrations.yaml + presença de envs.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    execute: async () => {
      try {
        const yaml = await readIntegrations().catch(() => null);
        const envChecks: Record<string, string[]> = {
          linx: ["LINX_CNPJ", "LINX_SAIDA_KEY"],
          woocommerce: ["WOOCOMMERCE_API_URL", "WOOCOMMERCE_CONSUMER_KEY"],
          mercadolivre: ["MELI_CLIENT_ID", "MELI_REFRESH_TOKEN"],
          amazon: ["AMAZON_SPAPI_CLIENT_ID", "AMAZON_SPAPI_REFRESH_TOKEN"],
          shopee: ["SHOPEE_PARTNER_ID", "SHOPEE_SHOP_ID"],
          meta: [
            "META_APP_ID",
            "META_APP_SECRET",
            "META_CLIENT_TOKEN",
            "META_BUSINESS_ID",
            "META_AD_ACCOUNT_ID",
            "META_REDIRECT_URL",
          ],
          google_ads: ["GOOGLE_CLIENT_ID", "GOOGLE_ADS_REFRESH_TOKEN"],
          tiktok_ads: ["TIKTOK_ADS_ACCESS_TOKEN"],
          x_ads: ["X_ADS_API_KEY", "X_ADS_ACCESS_TOKEN"],
        };
        const integrations = Object.entries(envChecks).map(([id, envs]) => {
          const missingEnvs = envs.filter((k) => !process.env[k]);
          const persisted = yaml?.[id as keyof typeof yaml] ?? null;
          let status: string = "pending";
          if (persisted?.status === "connected") status = "connected";
          else if (persisted?.status === "error") status = "error";
          else if (missingEnvs.length === 0) status = "available";
          return {
            id,
            status,
            missing_envs: missingEnvs,
            last_synced_at: persisted?.last_synced_at ?? null,
            last_error: persisted?.last_error ?? null,
          };
        });
        // Resilience health (@takk/bayesretry): open circuits indicate a
        // provider that keeps failing and is being spared (e.g. dead Shopee token).
        const health = await persistedHealth().catch(() => []);
        return {
          ok: true,
          data: {
            integrations,
            retry_health: health.map((h) => ({
              endpoint: h.endpoint,
              success_probability: round2(h.successProbability),
              circuit_open: h.circuitOpen,
            })),
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "erro",
        };
      }
    },
  },
};

/** Special tool HIM uses to return the final answer to the NHE. */
export const ANSWER_TO_NHE: FunctionDeclaration = {
  name: "answer_to_nhe",
  description:
    "Devolve a resposta final para o NHE. Use exatamente uma vez por turno, ao terminar a investigação.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      summary: {
        type: Type.STRING,
        description:
          "Resposta factual em 1 a 3 frases, em português, sem persona.",
      },
      data: {
        type: Type.OBJECT,
        description: "Dados estruturados opcionais (números, listas).",
      },
      sources: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'IDs das ferramentas usadas (ex.: "catalog_summary").',
      },
      citations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            source: { type: Type.STRING },
            quote: { type: Type.STRING },
          },
          required: ["source"],
        },
        description:
          "Citações verificáveis (cada item tem source + quote opcional).",
      },
      follow_up_questions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Sugestões de próximas perguntas (até 3).",
      },
      charts: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, description: "'bar' | 'line' | 'pie'." },
            title: { type: Type.STRING },
            data: { type: Type.OBJECT },
          },
          required: ["type", "title"],
        },
        description:
          "Especificação opcional de gráficos para o NHE renderizar.",
      },
      awaitingIntegration: {
        type: Type.BOOLEAN,
        description: "True se nenhuma integração relevante retornou dados.",
      },
    },
    required: ["summary"],
  },
};

function topBy<T>(
  items: T[],
  keyFn: (x: T) => string,
  limit: number,
): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = keyFn(item);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

export function getHimToolDeclarations(): FunctionDeclaration[] {
  return [...Object.values(TOOLS).map((t) => t.declaration), ANSWER_TO_NHE];
}

export async function executeHimTool(
  name: string,
  args: Record<string, unknown>,
): Promise<HimToolResult> {
  // Gemini sends "snake_case" names (no dot). We map back to the key.
  const tool = Object.values(TOOLS).find((t) => t.declaration.name === name);
  if (!tool) {
    return { ok: false, error: `Ferramenta desconhecida: ${name}` };
  }
  try {
    return await tool.execute(args);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "erro" };
  }
}
