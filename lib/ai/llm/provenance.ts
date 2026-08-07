import type { RouteAttempt } from "@takk/caduceus";
import { modelId, providerId } from "@takk/caduceus/provider";
import {
  provenanceOf,
  renderTraceMermaid,
  sealTrace,
  type TraceLike,
} from "@takk/caduceus/trace";

/**
 * NHE turn model provenance via @takk/caduceus (the /trace subpath).
 *
 * While glasshouse provides the agent graph (NHE -> HIM per scope),
 * caduceus provides the other lens: WHICH model/provider answered, the
 * attempt cascade (primary Gemini -> xAI Grok fallback), and a
 * tamper-evident SHA-256 SEAL of the routing decision. Uses only the pure
 * /trace helpers + the /provider brand constructors (not the Caduceus
 * transport, which is redundant with the already-integrated
 * keymesh+modelchain). Node-free, Web Crypto.
 */
const GEMINI_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
const XAI_MODEL = process.env.XAI_API_MODEL ?? "grok-4-1-fast-reasoning";

export interface TurnProvenanceInput {
  usedFallback: boolean;
  ok: boolean;
  latencyMs: number;
  costUsd?: number | undefined;
  error?: string | null | undefined;
}

export interface TurnProvenance {
  strategy: string;
  winnerModel: string | null;
  winnerProvider: string | null;
  attempts: Array<{
    model: string;
    provider: string;
    outcome: string;
    breaker: string;
  }>;
  /** SHA-256 seal of the canonical trace (integrity, not a signature). */
  seal: string;
  mermaid: string;
}

/**
 * Builds the turn's routing trace, derives the winner, and seals it.
 * The cascade mirrors the real wiring: Gemini (keymesh pool) first; on
 * total failure, modelchain drops to xAI Grok.
 */
export async function buildTurnProvenance(
  input: TurnProvenanceInput,
): Promise<TurnProvenance> {
  const attempts: RouteAttempt[] = [];

  if (!input.usedFallback) {
    attempts.push({
      model: modelId(GEMINI_MODEL),
      provider: providerId("gemini"),
      shape: "gemini",
      outcome: input.ok ? "success" : "failure",
      breakerState: input.ok ? "closed" : "open",
      latencyMs: input.latencyMs,
      ...(input.costUsd !== undefined ? { costUsd: input.costUsd } : {}),
      ...(input.error ? { error: input.error } : {}),
    });
  } else {
    attempts.push({
      model: modelId(GEMINI_MODEL),
      provider: providerId("gemini"),
      shape: "gemini",
      outcome: "failure",
      breakerState: "open",
      ...(input.error ? { error: input.error } : {}),
    });
    attempts.push({
      model: modelId(XAI_MODEL),
      provider: providerId("xai"),
      shape: "openai-compatible",
      outcome: input.ok ? "success" : "failure",
      breakerState: input.ok ? "closed" : "open",
      latencyMs: input.latencyMs,
      ...(input.costUsd !== undefined ? { costUsd: input.costUsd } : {}),
    });
  }

  const trace: TraceLike = {
    request: "nhe-turn",
    strategy: "sequential-cascade",
    attempts,
    ...(input.costUsd !== undefined ? { totalCostUsd: input.costUsd } : {}),
  };

  const winner = provenanceOf(trace);
  const seal = await sealTrace(trace);
  const mermaid = renderTraceMermaid(trace);

  return {
    strategy: "sequential-cascade",
    winnerModel: winner?.model ?? null,
    winnerProvider: winner?.provider ?? null,
    attempts: attempts.map((a) => ({
      model: a.model,
      provider: a.provider,
      outcome: a.outcome,
      breaker: a.breakerState,
    })),
    seal,
    mermaid,
  };
}
