/**
 * NHE/HIM behavioural observability — closes the "agent drift" gap.
 *
 * Wraps `@takk/behavioralai`: learns each agent's statistical fingerprint
 * (latency, cost, tokens, tool failure rate, finish reason) and detects
 * drift BEFORE it becomes a visible incident. Never sees message content —
 * only numbers and labels (strong for LGPD).
 *
 * `canary` mode: evaluates, learns, and persists, but does NOT dispatch to
 * external channels (recommended in the early days). State lives in the
 * MKD YAML pattern (no database); the per-instance limitation is the same
 * known debt (#4).
 */
import {
  type BehavioralAI,
  createBehavioralAI,
  type StateBackend,
  type TurnObservation,
} from "@takk/behavioralai";
import { z } from "zod";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

const STATE_PATH = "ai-behavior/state.yaml";

const snapshotSchema = z.object({
  version: z.literal(1),
  savedAt: z.number(),
  agents: z.record(z.string(), z.unknown()),
});

/** behavioralai StateBackend over the MKD YAML persistence. */
function yamlStateBackend(): StateBackend {
  return {
    async load() {
      const snap = await readYamlSafe(STATE_PATH, snapshotSchema);
      return snap ?? undefined;
    },
    async save(snapshot) {
      await writeYaml(STATE_PATH, snapshot, snapshotSchema);
    },
    async close() {
      /* nothing to release */
    },
  };
}

let radar: BehavioralAI | null = null;
function getRadar(): BehavioralAI {
  if (radar) return radar;
  radar = createBehavioralAI({
    sensitivity: "balanced",
    alerts: { canary: true },
    state: yamlStateBackend(),
  });
  return radar;
}

export interface ObserveTurnInput {
  readonly agentId: string;
  readonly latencyMs: number;
  readonly costUsd?: number | undefined;
  readonly inputTokens?: number | undefined;
  readonly outputTokens?: number | undefined;
  readonly toolCalls?: readonly { name: string; ok: boolean }[] | undefined;
  readonly finishReason?: string | undefined;
  readonly error?: boolean | undefined;
  readonly taskId?: string | undefined;
}

/**
 * Records a turn for the behavioural fingerprint. Best-effort: never throws
 * (observability must never take down the user's answer).
 */
export async function observeTurn(input: ObserveTurnInput): Promise<void> {
  try {
    const r = getRadar();
    await r.ready();
    const turn: TurnObservation = {
      agentId: input.agentId,
      latencyMs: input.latencyMs,
      ...(input.costUsd !== undefined ? { costUsd: input.costUsd } : {}),
      ...(input.inputTokens !== undefined
        ? { inputTokens: input.inputTokens }
        : {}),
      ...(input.outputTokens !== undefined
        ? { outputTokens: input.outputTokens }
        : {}),
      ...(input.toolCalls && input.toolCalls.length > 0
        ? { toolCalls: input.toolCalls }
        : {}),
      ...(input.finishReason ? { finishReason: input.finishReason } : {}),
      ...(input.error !== undefined ? { error: input.error } : {}),
      ...(input.taskId ? { taskId: input.taskId } : {}),
    };
    r.observe(turn);
    await r.flush();
  } catch {
    /* observability never takes down the turn */
  }
}
