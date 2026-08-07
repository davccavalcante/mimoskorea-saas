import { z } from "zod";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * HIM/NHE call auditing.
 *
 * Each turn is written to `data/state/ai-audit/{YYYY-MM-DD}.yaml` with
 * latency, an approximate token count (chars/4 heuristic), and errors.
 *
 * In-memory rate limit: a bucket per key (IP/userId). 30 req/min default.
 */

export const auditEntrySchema = z.object({
  ts: z.string().datetime(),
  agent: z.enum(["nhe", "him"]),
  /** Model that answered the turn (eval reproducibility). */
  model: z.string().optional(),
  question: z.string(),
  latency_ms: z.number().int().nonnegative(),
  approx_tokens_in: z.number().int().nonnegative(),
  approx_tokens_out: z.number().int().nonnegative(),
  /** Real tokens reported by the provider (when available). */
  real_tokens_in: z.number().int().nonnegative().optional(),
  real_tokens_out: z.number().int().nonnegative().optional(),
  /** Real turn cost via @takk/treasury (USD and micro-USD). */
  cost_usd: z.number().nonnegative().optional(),
  cost_micros: z.number().int().nonnegative().optional(),
  tools_used: z.array(z.string()),
  ok: z.boolean(),
  error: z.string().nullable().optional(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditFileSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(auditEntrySchema),
});
export type AuditFile = z.infer<typeof auditFileSchema>;

export async function recordAudit(entry: AuditEntry): Promise<void> {
  const date = entry.ts.slice(0, 10);
  const path = `ai-audit/${date}.yaml`;
  const current =
    (await readYaml(path, auditFileSchema)) ??
    auditFileSchema.parse({ date, entries: [] });
  current.entries.push(entry);
  // Keeps the file under control: max 1000 entries/day.
  if (current.entries.length > 1000)
    current.entries.splice(0, current.entries.length - 1000);
  await writeYaml(path, current, auditFileSchema);
}

export function approxTokens(text: string): number {
  // Heuristic: 1 token ≈ 4 chars in pt-BR.
  return Math.ceil(text.length / 4);
}

const buckets = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const LIMIT = 30;

/**
 * Sliding-window rate limit, 30 req/min per key. Throws Error 'rate-limited'.
 */
export function rateLimit(key: string): void {
  const now = Date.now();
  const arr = buckets.get(key) ?? [];
  const fresh = arr.filter((t) => now - t < WINDOW_MS);
  if (fresh.length >= LIMIT) {
    throw new Error("rate-limited");
  }
  fresh.push(now);
  buckets.set(key, fresh);
}
