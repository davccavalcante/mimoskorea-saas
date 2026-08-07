import {
  createModelchain,
  type ModelchainRouter,
  type RouterSnapshot,
} from "@takk/modelchain";
import { geminiModel, openaiModel } from "@takk/modelchain/providers";
import { getServerEnv } from "@/lib/env";
import { keyRotator, parseKeys } from "./keys";

/**
 * Multi-model failover router via @takk/modelchain.
 *
 * While `keymesh` handles KEY rotation within one provider, modelchain
 * handles the MODEL chain across providers: Gemini first, xAI Grok as
 * fallback (`sequential-fallback` — tries the first eligible model, drops
 * to the next on failure). Each model gets its own key pool via
 * `keyRotator` (round-robin over the env's comma-separated keys).
 *
 * Used as the NHE's safety net: when the primary Gemini loop
 * (tool-calling, streaming) fails entirely, the turn is regenerated here
 * as a single text, trying each configured provider in order.
 */
const GEMINI_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
const XAI_MODEL = process.env.XAI_API_MODEL ?? "grok-4-1-fast-reasoning";
const XAI_BASE_URL = "https://api.x.ai/v1";

let router: ModelchainRouter | null = null;
let built = false;

export function getFallbackRouter(): ModelchainRouter | null {
  if (built) return router;
  built = true;
  const env = getServerEnv();
  const geminiKeys = parseKeys(env.GEMINI_API_KEY);
  const xaiKeys = parseKeys(env.XAI_API_KEY);

  const models = [];
  if (geminiKeys.length > 0) {
    models.push(
      geminiModel(GEMINI_MODEL, {
        cost: { costPer1kInput: 0.0003, costPer1kOutput: 0.0025 },
        keys: keyRotator(geminiKeys),
      }),
    );
  }
  if (xaiKeys.length > 0) {
    models.push(
      openaiModel(XAI_MODEL, {
        cost: { costPer1kInput: 0.002, costPer1kOutput: 0.01 },
        baseUrl: XAI_BASE_URL,
        keys: keyRotator(xaiKeys),
      }),
    );
  }
  if (models.length === 0) {
    router = null;
    return null;
  }
  router = createModelchain({
    models,
    strategy: "sequential-fallback",
    retry: { max: 2, baseMs: 300, jitter: true },
    telemetry: { enabled: true },
  });
  return router;
}

export interface FallbackResult {
  text: string;
  modelId: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Regenerates an answer through the failover chain. Returns `null` if no
 * provider is configured or all failed without text.
 */
export async function completeWithFallback(params: {
  system: string;
  prompt: string;
  signal?: AbortSignal | undefined;
}): Promise<FallbackResult | null> {
  const r = getFallbackRouter();
  if (!r) return null;
  const res = await r.complete({
    prompt: params.prompt,
    system: params.system,
    maxTokens: 2048,
    temperature: 0.4,
    ...(params.signal ? { signal: params.signal } : {}),
  });
  if (!res.text) return null;
  return {
    text: res.text,
    modelId: String(res.modelId),
    provider: res.providerName,
    inputTokens: res.usage.inputTokens,
    outputTokens: res.usage.outputTokens,
  };
}

/** Router snapshot (models, circuits) for observability. */
export function inspectRouter(): RouterSnapshot | null {
  const r = getFallbackRouter();
  return r ? r.inspect() : null;
}
