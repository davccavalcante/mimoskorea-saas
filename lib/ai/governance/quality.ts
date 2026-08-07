/**
 * HIM→NHE contract quality gate — closes the "no contract validation" gap.
 *
 * Wraps `@takk/tribunal` (governed verification, zero-dep, edge-safe):
 * deterministic evaluators (schema + regex) validate that the HIM answer
 * (`{summary,data,sources,citations,...}`) is well-formed and free of
 * placeholder/serialization leaks BEFORE the NHE speaks. Near-zero cost
 * (no extra LLM); runs between HIM and NHE, never talking to the user (§7).
 */
import {
  asCandidateId,
  regexEvaluator,
  type SchemaSpec,
  schemaEvaluator,
  Tribunal,
  type VerdictOutcome,
} from "@takk/tribunal";
import type { HimAnswer } from "@/lib/ai/types";

/** Minimal shape of the HimAnswer contract (JSON). */
const HIM_ANSWER_SCHEMA: SchemaSpec = {
  type: "object",
  required: ["summary"],
  properties: {
    summary: { type: "string" },
  },
};

/**
 * Patterns that betray a broken answer: leaked serialized values,
 * development placeholders, NaN. `mustMatch:false` → fails on match.
 */
const LEAK_PATTERN =
  /\[object Object\]|\bundefined\b|\bNaN\b|<<[^>]*>>|\bTODO\b|\bFIXME\b/i;

let tribunal: Tribunal | null = null;
function getTribunal(): Tribunal {
  if (tribunal) return tribunal;
  tribunal = new Tribunal({
    evaluators: [
      schemaEvaluator({
        id: "him-contract-schema",
        schema: HIM_ANSWER_SCHEMA,
        failSeverity: "major",
      }),
      regexEvaluator({
        id: "him-leak-guard",
        pattern: LEAK_PATTERN,
        mustMatch: false,
        failSeverity: "major",
      }),
    ],
    policy: { failAtOrAbove: "major" },
  });
  return tribunal;
}

export interface QualityVerdict {
  readonly ok: boolean;
  readonly outcome: VerdictOutcome;
  /** Failure reasons (for log/observability). */
  readonly reasons: readonly string[];
  /** True when the summary is empty/whitespace-only — must not be shown. */
  readonly emptySummary: boolean;
}

/**
 * Assesses the HIM answer against the contract. Best-effort: never throws
 * (a gate failure degrades to "ok" and lets the answer through).
 */
export async function assessHimAnswer(
  answer: HimAnswer,
): Promise<QualityVerdict> {
  const emptySummary = !answer.summary || answer.summary.trim().length === 0;
  try {
    const content = JSON.stringify(answer);
    const verdict = await getTribunal().tryCandidate({
      id: asCandidateId("him-answer"),
      content,
    });
    const reasons = verdict.findings
      .filter((f) => !f.passed)
      .map((f) => `${f.source}: ${f.reason}`);
    return {
      ok: verdict.outcome === "pass" && !emptySummary,
      outcome: verdict.outcome,
      reasons,
      emptySummary,
    };
  } catch {
    // The gate never blocks due to its own error.
    return {
      ok: !emptySummary,
      outcome: "inconclusive",
      reasons: [],
      emptySummary,
    };
  }
}
