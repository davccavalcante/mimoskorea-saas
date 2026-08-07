import { createGlasshouse } from "@takk/glasshouse";
import { z } from "zod";
import { buildTurnProvenance } from "@/lib/ai/llm/provenance";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

/**
 * NHE turn observability via @takk/glasshouse.
 *
 * An NHE turn is already a mini-swarm: NHE (agent) -> ask_him (handoff) ->
 * HIM queries read tools -> answer_to_nhe. Previously this was observed
 * only as flat numbers (behavioralai) and one audit line. glasshouse wraps
 * the turn in a span tree and, on top of it, provides the agent graph
 * (mermaid), failure attribution (which scope was the root cause), and
 * token/cost totals.
 *
 * v1 rebuilds the span tree from the signals the route already collects
 * (toolCalls, model, usage, latency, error) in the finally block — without
 * touching the NHE/HIM hot loop. Real per-hop timing would come from
 * instrumenting the loop later; the graph, attribution, and ok/error status
 * are already correct.
 *
 * Constitution: uses ONLY the root import (node-free/Web Crypto), NEVER the
 * /node entrypoint (fs-hardcoded). Persists via YAML (snapshot() ->
 * writeYaml). Never records message content (LGPD) — only
 * scope/ok/tokens/cost/model.
 */

const traceRecordSchema = z.object({
  trace_id: z.string(),
  ts: z.string().datetime(),
  agent: z.string(),
  model: z.string(),
  ok: z.boolean(),
  duration_ms: z.number().int().nonnegative(),
  tokens_in: z.number().int().nonnegative().optional(),
  tokens_out: z.number().int().nonnegative().optional(),
  cost_usd: z.number().nonnegative().optional(),
  span_count: z.number().int().nonnegative(),
  /** Agent blamed for the failure, if any (via glasshouse.attribute()). */
  culprit_agent: z.string().nullable(),
  /** HIM scope that failed, derived from the toolCalls (more precise than the agent). */
  culprit_scope: z.string().nullable(),
  tools: z.array(z.object({ scope: z.string(), ok: z.boolean() })),
  /** The turn's agent-graph in Mermaid (read-only visual receipt). */
  mermaid: z.string(),
  /**
   * Model provenance (@takk/caduceus): which model/provider answered in
   * the Gemini -> xAI cascade, with a tamper-evident SHA-256 seal of the routing decision.
   */
  model_provenance: z
    .object({
      strategy: z.string(),
      winner_model: z.string().nullable(),
      winner_provider: z.string().nullable(),
      seal: z.string(),
    })
    .optional(),
});
export type TraceRecord = z.infer<typeof traceRecordSchema>;

const traceFileSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  traces: z.array(traceRecordSchema),
});
export type TraceFile = z.infer<typeof traceFileSchema>;

export interface TurnTraceInput {
  agent: "nhe" | "nhe:xai";
  model: string;
  startedAt: number;
  endedAt: number;
  usage?: { inputTokens: number; outputTokens: number } | undefined;
  costUsd?: number | undefined;
  toolCalls: Array<{ name: string; ok: boolean }>;
  error: string | null;
}

/**
 * Traces one NHE turn and persists the receipt to `ai-traces/{date}.yaml`.
 * Best-effort: observability never breaks the turn.
 */
export async function traceTurn(input: TurnTraceInput): Promise<void> {
  try {
    const gh = createGlasshouse({ audit: true });
    const root = gh.startSpan("nhe.turn", {
      kind: "agent",
      agentId: input.agent,
      model: input.model,
      startTime: input.startedAt,
      attributes: { fallback: input.agent === "nhe:xai" },
    });
    root.setModel(input.model);
    if (input.usage) {
      root.setUsage({
        inputTokens: input.usage.inputTokens,
        outputTokens: input.usage.outputTokens,
        ...(input.costUsd !== undefined ? { costUsd: input.costUsd } : {}),
      });
    }

    // One child span per HIM query (NHE -> HIM handoff over a scope).
    for (const call of input.toolCalls) {
      const scope = call.name.replace(/^him:/, "");
      const child = root.startChild(`him.${scope}`, {
        kind: "handoff",
        agentId: "him",
        startTime: input.startedAt,
      });
      child.setStatus(call.ok ? "ok" : "error");
      await child.end(input.endedAt);
    }

    root.setStatus(input.error ? "error" : "ok", input.error ?? undefined);
    if (input.error) root.recordError(new Error(input.error));
    await root.end(input.endedAt);

    const snap = gh.snapshot();
    const attribution = gh.attribute();
    const failedTool = input.toolCalls.find((c) => !c.ok);

    // Sealed model provenance (@takk/caduceus): the routing lens.
    const provenance = await buildTurnProvenance({
      usedFallback: input.agent === "nhe:xai",
      ok: !input.error,
      latencyMs: Math.max(0, input.endedAt - input.startedAt),
      costUsd: input.costUsd,
      error: input.error,
    }).catch(() => null);

    const rec: TraceRecord = {
      trace_id: snap.traceId,
      ts: new Date(input.startedAt).toISOString(),
      agent: input.agent,
      model: input.model,
      ok: !input.error,
      duration_ms: Math.max(0, input.endedAt - input.startedAt),
      ...(input.usage
        ? {
            tokens_in: input.usage.inputTokens,
            tokens_out: input.usage.outputTokens,
          }
        : {}),
      ...(input.costUsd !== undefined ? { cost_usd: input.costUsd } : {}),
      span_count: snap.spanCount,
      culprit_agent: attribution.culpritAgent ?? null,
      culprit_scope: failedTool ? failedTool.name.replace(/^him:/, "") : null,
      tools: input.toolCalls.map((c) => ({
        scope: c.name.replace(/^him:/, ""),
        ok: c.ok,
      })),
      mermaid: gh.mermaid(),
      ...(provenance
        ? {
            model_provenance: {
              strategy: provenance.strategy,
              winner_model: provenance.winnerModel,
              winner_provider: provenance.winnerProvider,
              seal: provenance.seal,
            },
          }
        : {}),
    };

    const date = rec.ts.slice(0, 10);
    const path = `ai-traces/${date}.yaml`;
    const current = (await readYamlSafe(path, traceFileSchema)) ?? {
      date,
      traces: [],
    };
    current.traces.push(rec);
    // Cap of 500 traces/day (same discipline as the audit/ledger).
    if (current.traces.length > 500) {
      current.traces.splice(0, current.traces.length - 500);
    }
    await writeYaml(path, current, traceFileSchema);
  } catch {
    // Observability is best-effort: never propagates an error to the turn.
  }
}

/** Reads one day's traces (for the observability page). Null-safe. */
export async function readTraces(date: string): Promise<TraceRecord[]> {
  const file = await readYamlSafe(`ai-traces/${date}.yaml`, traceFileSchema);
  return file?.traces ?? [];
}
