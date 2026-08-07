import { requireEnv } from "@/lib/env";

/**
 * xAI Grok client (OpenAI-compatible API).
 *
 * Status: LIVE as the NHE failover through the @takk/modelchain chain
 * (`lib/ai/llm/router.ts`); also consumed by the settings probe and the
 * standalone failover smoke script.
 *
 * Docs: https://docs.x.ai/api
 */

const API_BASE = "https://api.x.ai/v1";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatCompletionResponse {
  text: string;
  finishReason: string | null;
  usage?:
    | { prompt_tokens: number; completion_tokens: number; total_tokens: number }
    | undefined;
}

export async function chatCompletion(
  opts: ChatCompletionOptions,
): Promise<ChatCompletionResponse> {
  const apiKey = requireEnv("XAI_API_KEY");
  const model =
    opts.model ?? process.env.XAI_API_MODEL ?? "grok-4-1-fast-reasoning";

  const res = await fetch(`${API_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 2048,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`xAI ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string }; finish_reason?: string }[];
    usage?: {
      prompt_tokens: number;
      completion_tokens: number;
      total_tokens: number;
    };
  };
  const choice = data.choices?.[0];
  return {
    text: choice?.message?.content ?? "",
    finishReason: choice?.finish_reason ?? null,
    usage: data.usage,
  };
}
