import type { GoogleGenAI } from "@google/genai";
import {
  createKeymesh,
  type KeymeshExtras,
  type PoolSnapshot,
} from "@takk/keymesh";
import { geminiAdapter } from "@takk/keymesh/gemini";
import { getServerEnv } from "@/lib/env";
import { parseKeys } from "./keys";

/**
 * Gemini key pool via @takk/keymesh.
 *
 * `GEMINI_API_KEY` may hold several comma-separated keys. keymesh wraps
 * `GoogleGenAI` in a proxy that, on each call, picks the next healthy key
 * (`sequential-then-rotate`: exhausts the first until it fails, then
 * rotates), opens a per-key circuit on repeated failures, and retries with
 * backoff. A single key = a pool of 1 (behaviour identical to the plain
 * client, with retry on top).
 *
 * The returned client is a full `GoogleGenAI` — `models.generateContent`
 * and `models.generateContentStream` work unchanged in the NHE/HIM.
 * `inspectGeminiPool()` exposes the pool's health to the observability page.
 */
let pooled: (GoogleGenAI & KeymeshExtras) | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (pooled) return pooled;
  const env = getServerEnv();
  const keys = parseKeys(env.GEMINI_API_KEY);
  // The schema guarantees GEMINI_API_KEY.min(1); parseKeys never returns empty here.
  pooled = createKeymesh<GoogleGenAI>({
    provider: geminiAdapter,
    keys,
    strategy: "sequential-then-rotate",
    circuitBreaker: { threshold: 3, cooldownMs: 30_000 },
    // Lean retry: Gemini SDK calls are already slow on 503 (the preview
    // model suffers "high demand"); retrying 4x would multiply the failure
    // latency to ~100s. 1 retry + a bounded total budget fails fast and
    // hands over to the modelchain failover without hammering the provider.
    retry: { max: 1, baseMs: 400, jitter: true, totalBudgetMs: 12_000 },
    telemetry: { enabled: true },
  });
  return pooled;
}

/**
 * Gemini pool health snapshot. Builds the pool on demand (cheap, in-memory
 * clients only, zero network) so observability can show the configured keys
 * and circuit states even in a worker that has not served a turn yet (the
 * singleton does not cross RSC/route-handler workers in Next).
 */
export function inspectGeminiPool(): PoolSnapshot | null {
  try {
    getGeminiClient(); // ensures the pool is built in this worker
    return pooled ? pooled.inspect() : null;
  } catch {
    return null;
  }
}

/**
 * Live Gemini health check through the keymesh pool: a minimal turn that
 * validates authentication and routing. Re-throws on credential/network
 * errors (for the "Test connection" toast). Success = the call resolved
 * (the key authenticated).
 */
export async function pingGemini(): Promise<{
  model: string;
  latencyMs: number;
}> {
  const model = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
  const ai = getGeminiClient();
  const start = Date.now();
  await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: "ping" }] }],
    config: { temperature: 0, maxOutputTokens: 8 },
  });
  return { model, latencyMs: Date.now() - start };
}

/** Number of configured Gemini keys (read from the env, values never materialized). */
export function geminiKeyCount(): number {
  return parseKeys(getServerEnv().GEMINI_API_KEY).length;
}
