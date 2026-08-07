import type { PoolSnapshot } from "@takk/keymesh";
import type { RouterSnapshot } from "@takk/modelchain";
import { auditFileSchema } from "@/lib/ai/audit";
import { listConversationIds } from "@/lib/ai/history";
import { getServerEnv } from "@/lib/env";
import { readYamlSafe } from "@/lib/state/yaml";
import { geminiKeyCount, inspectGeminiPool } from "./gemini-pool";
import { parseKeys } from "./keys";
import { inspectRouter } from "./router";

const GEMINI_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
const XAI_MODEL = process.env.XAI_API_MODEL ?? "grok-4-1-fast-reasoning";

export interface LlmDailyUsage {
  date: string;
  turns: number;
  okTurns: number;
  errorTurns: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  avgLatencyMs: number;
  nheTurns: number;
  himTurns: number;
  topTools: Array<{ tool: string; count: number }>;
}

export interface LlmHealth {
  gemini: { model: string; keyCount: number; pool: PoolSnapshot | null };
  xai: { model: string; keyCount: number; enabled: boolean };
  router: RouterSnapshot | null;
  usage: LlmDailyUsage;
  conversations: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readDailyUsage(date: string): Promise<LlmDailyUsage> {
  const file = await readYamlSafe(`ai-audit/${date}.yaml`, auditFileSchema);
  const empty: LlmDailyUsage = {
    date,
    turns: 0,
    okTurns: 0,
    errorTurns: 0,
    tokensIn: 0,
    tokensOut: 0,
    costUsd: 0,
    avgLatencyMs: 0,
    nheTurns: 0,
    himTurns: 0,
    topTools: [],
  };
  if (!file || file.entries.length === 0) return empty;

  const toolCounts = new Map<string, number>();
  let tokensIn = 0;
  let tokensOut = 0;
  let costUsd = 0;
  let latencySum = 0;
  let ok = 0;
  let nhe = 0;
  let him = 0;
  for (const e of file.entries) {
    tokensIn += e.real_tokens_in ?? e.approx_tokens_in;
    tokensOut += e.real_tokens_out ?? e.approx_tokens_out;
    costUsd += e.cost_usd ?? 0;
    latencySum += e.latency_ms;
    if (e.ok) ok += 1;
    if (e.agent === "nhe") nhe += 1;
    else him += 1;
    for (const t of e.tools_used)
      toolCounts.set(t, (toolCounts.get(t) ?? 0) + 1);
  }
  const topTools = [...toolCounts.entries()]
    .map(([tool, count]) => ({ tool, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    date,
    turns: file.entries.length,
    okTurns: ok,
    errorTurns: file.entries.length - ok,
    tokensIn,
    tokensOut,
    costUsd,
    avgLatencyMs: Math.round(latencySum / file.entries.length),
    nheTurns: nhe,
    himTurns: him,
    topTools,
  };
}

/**
 * Gathers the AI layer's real state for the observability page: the Gemini
 * key pool (@takk/keymesh), the failover chain (@takk/modelchain), the
 * day's usage (audit), and the number of persisted conversations. Zero
 * invented data — everything read from disk or the routers' in-memory snapshots.
 */
export async function getLlmHealth(): Promise<LlmHealth> {
  const env = getServerEnv();
  const xaiKeys = parseKeys(env.XAI_API_KEY);
  const [usage, conversationIds] = await Promise.all([
    readDailyUsage(todayIso()),
    listConversationIds(),
  ]);

  return {
    gemini: {
      model: GEMINI_MODEL,
      keyCount: geminiKeyCount(),
      pool: inspectGeminiPool(),
    },
    xai: {
      model: XAI_MODEL,
      keyCount: xaiKeys.length,
      enabled: xaiKeys.length > 0,
    },
    router: inspectRouter(),
    usage,
    conversations: conversationIds.length,
  };
}
