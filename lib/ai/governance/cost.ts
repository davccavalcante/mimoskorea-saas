/**
 * AI layer (NHE ↔ HIM) cost governance — closes the "unmeasured cost" gap.
 *
 * Wraps `@takk/treasury` (deterministic cost engine, zero-dep, edge-safe):
 *  - Explicit price table of the MKD models (Gemini flash + xAI Grok),
 *    overridable via `withPrices` — prices change, we never fetch them
 *    over the network.
 *  - Pre-flight `authorizeTurn()`: estimates the turn's expected cost and
 *    refuses BEFORE spending when it busts the per-request or per-day
 *    ceiling (graceful degradation, no user-facing exception).
 *  - `recordTurnCost()`: computes the turn's REAL cost from the provider's
 *    `usageMetadata` and persists the daily accumulator in YAML.
 *
 * The daily ceiling lives in `data/state/ai-cost/{YYYY-MM-DD}.yaml` — a
 * shared source of truth, which solves the distributed cap for cost (the
 * per-instance debt remains only for the rate limit).
 */
import {
  asModelId,
  BudgetLedger,
  budgetFromUsd,
  DEFAULT_PRICE_TABLE,
  estimateCost,
  type ModelId,
  type ModelPrice,
  micros,
  type TokenUsage,
  toUsd,
  type UsdMicros,
  withPrices,
} from "@takk/treasury";
import { z } from "zod";
import { approxTokens } from "@/lib/ai/audit";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

const GEMINI_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
const XAI_MODEL = process.env.XAI_API_MODEL ?? "grok-3";

/**
 * MKD model price profiles, in micro-USD per million tokens.
 * Reference 2026-07 — OVERRIDABLE (provider prices change). If a model id
 * is not here, it falls back to the package's `DEFAULT_PRICE_TABLE`.
 */
const MKD_PRICES: readonly ModelPrice[] = [
  {
    model: asModelId(GEMINI_MODEL),
    provider: "google",
    inputPerMTok: 300_000, //  $0.30 / Mtok
    outputPerMTok: 2_500_000, //  $2.50 / Mtok
    cacheReadPerMTok: 75_000, //  $0.075 / Mtok
    cacheWritePerMTok: 383_000, //  $0.383 / Mtok
    contextWindow: 1_048_576,
    cacheMinTokens: 1_024,
    cacheTtlSeconds: 3_600,
  },
  {
    model: asModelId(XAI_MODEL),
    provider: "xai",
    inputPerMTok: 2_000_000, //  $2.00 / Mtok
    outputPerMTok: 10_000_000, // $10.00 / Mtok
    cacheReadPerMTok: 500_000, //  $0.50 / Mtok
    cacheWritePerMTok: 2_000_000, // $2.00 / Mtok
    contextWindow: 131_072,
    cacheMinTokens: 1_024,
    cacheTtlSeconds: 3_600,
  },
];

const PRICE_TABLE = withPrices(MKD_PRICES, DEFAULT_PRICE_TABLE);

/** Spending ceilings (USD). `0`/absent = no limit in that dimension. */
function budgetUsd(): { perRequest?: number; perDay?: number } {
  const perRequest = Number(process.env.AI_BUDGET_PER_REQUEST_USD ?? "0.50");
  const perDay = Number(process.env.AI_BUDGET_PER_DAY_USD ?? "15");
  const out: { perRequest?: number; perDay?: number } = {};
  if (Number.isFinite(perRequest) && perRequest > 0)
    out.perRequest = perRequest;
  if (Number.isFinite(perDay) && perDay > 0) out.perDay = perDay;
  return out;
}

/** Conservative overhead of system + context tokens per NHE turn. */
const PROMPT_OVERHEAD_TOKENS = 1_800;
/** Assumed output ceiling for the pre-flight (conservative guess). */
const MAX_OUTPUT_TOKENS_GUESS = 1_000;

const costFileSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  spent_micros: z.number().int().nonnegative(),
  turns: z.number().int().nonnegative(),
  by_model: z.record(
    z.string(),
    z.object({
      micros: z.number().int().nonnegative(),
      turns: z.number().int().nonnegative(),
    }),
  ),
});
type CostFile = z.infer<typeof costFileSchema>;

function costPath(date: string): string {
  return `ai-cost/${date}.yaml`;
}

function today(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** The model's price, resolving unknown ids to the default Gemini. */
function modelId(model: string): ModelId {
  const id = asModelId(model);
  return PRICE_TABLE.has(id) ? id : asModelId(GEMINI_MODEL);
}

/** Cost in micro-USD of an already-known token usage. */
function costOfUsage(usage: TokenUsage, model: string): UsdMicros {
  return estimateCost(usage, modelId(model), PRICE_TABLE).totalMicros;
}

export interface AuthorizeTurn {
  readonly allowed: boolean;
  /** Breached cap, when denied. */
  readonly breachedScope?: "request" | "day";
  readonly estimateUsd: number;
  readonly daySpentUsd: number;
  /** Remaining headroom under the daily cap, in USD. */
  readonly remainingDayUsd: number;
}

/**
 * Pre-flight: estimates the turn's expected cost and checks it against the
 * per-request and per-day ceilings (the latter read from the day's YAML).
 * Never throws.
 */
export async function authorizeTurn(params: {
  question: string;
  model?: string | undefined;
  nowMs?: number | undefined;
}): Promise<AuthorizeTurn> {
  const nowMs = params.nowMs ?? Date.now();
  const model = params.model ?? GEMINI_MODEL;
  const expected: TokenUsage = {
    inputTokens: approxTokens(params.question) + PROMPT_OVERHEAD_TOKENS,
    outputTokens: MAX_OUTPUT_TOKENS_GUESS,
  };
  const estimateMicros = costOfUsage(expected, model);

  const day = today(nowMs);
  const file = await readYamlSafe(costPath(day), costFileSchema);
  const daySpent = micros(file?.spent_micros ?? 0);

  // Uses the treasury's real primitive: seeds the day's spend into a fresh
  // ledger and authorizes the new estimate (checks perRequest and perDay at once).
  const budget = budgetUsd();
  const ledger = new BudgetLedger({
    limits: budgetFromUsd(budget),
    clock: () => nowMs,
  });
  if (daySpent > 0) ledger.record(daySpent, { now: nowMs });
  const auth = ledger.authorize(estimateMicros, { now: nowMs });

  const perDayMicros = budget.perDay ? budget.perDay * 1_000_000 : Infinity;
  const remainingDay = Number.isFinite(perDayMicros)
    ? Math.max(0, perDayMicros - Number(daySpent))
    : Infinity;

  const result: AuthorizeTurn = {
    allowed: auth.allowed,
    estimateUsd: toUsd(estimateMicros),
    daySpentUsd: toUsd(daySpent),
    remainingDayUsd: Number.isFinite(remainingDay)
      ? toUsd(micros(remainingDay))
      : Infinity,
  };
  if (!auth.allowed && auth.breachedScope) {
    return {
      ...result,
      breachedScope: auth.breachedScope === "day" ? "day" : "request",
    };
  }
  return result;
}

/**
 * Daily cost series (USD) of the last `lookbackDays` days, from the
 * persisted ledger. Only days with spend > 0. Input for @takk/tokenforecast.
 */
export async function readDailyCostUsd(
  lookbackDays: number,
  nowMs: number = Date.now(),
): Promise<{ date: string; usd: number }[]> {
  const out: { date: string; usd: number }[] = [];
  const span = Math.max(1, Math.floor(lookbackDays));
  for (let i = span - 1; i >= 0; i--) {
    const day = today(nowMs - i * 86_400_000);
    const file = await readYamlSafe(costPath(day), costFileSchema);
    if (file && file.spent_micros > 0) {
      out.push({ date: day, usd: toUsd(micros(file.spent_micros)) });
    }
  }
  return out;
}

export interface RecordedCost {
  readonly costMicros: number;
  readonly costUsd: number;
  readonly dayTotalUsd: number;
}

/**
 * Records the REAL turn cost (from the provider's usage) into the ledger
 * accumulator in YAML. Best-effort: never throws so the stream stays up.
 */
export async function recordTurnCost(params: {
  usage: TokenUsage;
  model: string;
  nowMs?: number | undefined;
}): Promise<RecordedCost> {
  const nowMs = params.nowMs ?? Date.now();
  const costMicros = costOfUsage(params.usage, params.model);
  const day = today(nowMs);
  const path = costPath(day);

  try {
    const current: CostFile =
      (await readYamlSafe(path, costFileSchema)) ??
      ({
        date: day,
        spent_micros: 0,
        turns: 0,
        by_model: {},
      } satisfies CostFile);
    const key = params.model;
    const prev = current.by_model[key] ?? { micros: 0, turns: 0 };
    const next: CostFile = {
      date: day,
      spent_micros: current.spent_micros + Number(costMicros),
      turns: current.turns + 1,
      by_model: {
        ...current.by_model,
        [key]: {
          micros: prev.micros + Number(costMicros),
          turns: prev.turns + 1,
        },
      },
    };
    await writeYaml(path, next, costFileSchema);
    return {
      costMicros: Number(costMicros),
      costUsd: toUsd(costMicros),
      dayTotalUsd: toUsd(micros(next.spent_micros)),
    };
  } catch {
    return {
      costMicros: Number(costMicros),
      costUsd: toUsd(costMicros),
      dayTotalUsd: toUsd(costMicros),
    };
  }
}
