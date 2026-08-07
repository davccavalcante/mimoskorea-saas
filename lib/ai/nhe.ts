import { type Content, type FunctionDeclaration, Type } from "@google/genai";
import { approxTokens } from "./audit";
import { askHim, usageOf } from "./him";
import { getGeminiClient } from "./llm/gemini-pool";
import { completeWithFallback } from "./llm/router";
import { NHE_SYSTEM_PROMPT } from "./prompts";
import type {
  ChatMessage,
  HimScope,
  NheEvent,
  NheTurnResult,
  TokenUsageDelta,
} from "./types";

const NHE_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
// Fallback aligned with the modelchain router/provenance/health default.
const XAI_MODEL = process.env.XAI_API_MODEL ?? "grok-4-1-fast-reasoning";
const MAX_TOOL_HOPS = 4;

/**
 * The single friendly message shown to the user when both the primary model
 * and the failover fail. Technical detail (model/provider names, HTTP)
 * NEVER reaches the chat bubble: it stays in the server-side log + the
 * glasshouse/caduceus trace.
 */
export const NHE_UNAVAILABLE_MESSAGE =
  "O assistente está temporariamente indisponível: os modelos de IA estão esgotados ou sem crédito no momento. Tente novamente em instantes.";

const ASK_HIM_TOOL: FunctionDeclaration = {
  name: "ask_him",
  description:
    "Consulta o motor interno HIM para obter qualquer dado factual sobre o sistema MKD do cliente (vendas, catálogo, marketing, financeiro, logística, integrações). Use sempre que a resposta depender de dados reais.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      scope: {
        type: Type.STRING,
        description:
          "Módulo: 'catalog' | 'sales' | 'marketing' | 'finance' | 'logistics' | 'analytics' | 'ops' | 'system'.",
      },
      question: {
        type: Type.STRING,
        description: "Pergunta factual em português, clara e específica.",
      },
    },
    required: ["scope", "question"],
  },
};

function toGeminiContents(messages: ChatMessage[]): Content[] {
  return messages.map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.content }],
  }));
}

/**
 * Runs one NHE turn with streaming through the `emit` callback.
 *
 * Loop:
 *  1. Asks Gemini for an answer with the ask_him tool available.
 *  2. On a function call, runs askHim() and returns the result to the model.
 *  3. On text, streams it (delta by delta) to the client via emit.
 *
 * NHE is the only surface that produces user-visible text.
 */
export async function runNheTurn(params: {
  messages: ChatMessage[];
  pageContext?: string | undefined;
  emit: (event: NheEvent) => void;
  signal?: AbortSignal | undefined;
}): Promise<NheTurnResult> {
  const { messages, pageContext, emit, signal } = params;
  const ai = getGeminiClient();

  // Token usage accumulator for the whole turn (NHE + HIM sub-calls),
  // for real cost via @takk/treasury in the route.
  const usage: TokenUsageDelta = {
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
  };
  const accUsage = (u: TokenUsageDelta) => {
    usage.inputTokens += u.inputTokens;
    usage.outputTokens += u.outputTokens;
    usage.cachedInputTokens += u.cachedInputTokens;
  };
  let usedFallback = false;
  let fallbackModel = XAI_MODEL;
  const finalize = (): NheTurnResult => ({
    model: usedFallback ? fallbackModel : NHE_MODEL,
    usage,
    usedFallback,
  });

  const turnId = crypto.randomUUID();
  emit({ type: "turn-start", id: turnId });

  const contents = toGeminiContents(messages);
  const systemInstruction = pageContext
    ? `${NHE_SYSTEM_PROMPT}\n\n# Contexto\nO usuário está na rota: ${pageContext}.`
    : NHE_SYSTEM_PROMPT;

  try {
    for (let hop = 0; hop < MAX_TOOL_HOPS; hop++) {
      if (signal?.aborted) break;

      // First pass: tries to resolve via tool calls (non-streaming).
      // Known trade-off: the probe + re-stream design doubles the input
      // cost of the FINAL hop (the same context is billed twice); accepted
      // for reliable tool detection with the thinking models.
      const probe = await ai.models.generateContent({
        model: NHE_MODEL,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: [ASK_HIM_TOOL] }],
          temperature: 0.4,
        },
      });

      accUsage(usageOf(probe));
      const calls = probe.functionCalls ?? [];
      if (calls.length > 0) {
        // Records the model turn with the calls and runs each ask_him in parallel.
        // Gemini 3 (thinking): using the ORIGINAL content preserves the
        // thoughtSignature; rebuilding manually causes 400
        // "missing thought_signature" on hop 2.
        const probeContent = probe.candidates?.[0]?.content;
        contents.push(
          probeContent ?? {
            role: "model",
            parts: calls.map((c) => ({
              functionCall: {
                name: c.name ?? "",
                args: (c.args ?? {}) as Record<string, unknown>,
              },
            })),
          },
        );

        const toolParts = await Promise.all(
          calls.map(async (c) => {
            const args = (c.args ?? {}) as {
              scope?: string;
              question?: string;
            };
            const scope = (args.scope ?? "system") as HimScope;
            const question = args.question ?? "";
            emit({ type: "him-query", scope, question });
            const answer = await askHim({ scope, question, onUsage: accUsage });
            emit({
              type: "him-result",
              scope,
              ok: !answer.awaitingIntegration,
            });
            return {
              functionResponse: {
                name: c.name ?? "",
                response: answer as unknown as Record<string, unknown>,
              },
            };
          }),
        );
        contents.push({ role: "user", parts: toolParts });
        // The next hop tries to generate text now that HIM data is in.
        continue;
      }

      // No pending calls: re-runs in streaming mode to deliver the text.
      const stream = await ai.models.generateContentStream({
        model: NHE_MODEL,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: [ASK_HIM_TOOL] }],
          temperature: 0.4,
        },
      });

      let streamedAny = false;
      let lateCalls: typeof calls = [];
      let lateContent: Content | null = null;
      for await (const chunk of stream) {
        if (signal?.aborted) break;
        accUsage(usageOf(chunk));
        const text = chunk.text;
        if (text) {
          streamedAny = true;
          emit({ type: "nhe-delta", text });
        }
        const fc = chunk.functionCalls;
        if (fc && fc.length > 0) {
          lateCalls = fc;
          // Preserves the original content (thoughtSignature, Gemini 3 thinking).
          lateContent = chunk.candidates?.[0]?.content ?? null;
        }
      }

      // If the model decided to call a tool mid-stream, process it and
      // continue the loop. DELIBERATE text priority: when the stream yields
      // BOTH text and late calls, the text already reached the user, so the
      // calls are dropped and the turn ends (no post-text tool run).
      if (lateCalls.length > 0 && !streamedAny) {
        contents.push(
          lateContent ?? {
            role: "model",
            parts: lateCalls.map((c) => ({
              functionCall: {
                name: c.name ?? "",
                args: (c.args ?? {}) as Record<string, unknown>,
              },
            })),
          },
        );
        const toolParts = await Promise.all(
          lateCalls.map(async (c) => {
            const args = (c.args ?? {}) as {
              scope?: string;
              question?: string;
            };
            const scope = (args.scope ?? "system") as HimScope;
            const question = args.question ?? "";
            emit({ type: "him-query", scope, question });
            const answer = await askHim({ scope, question, onUsage: accUsage });
            emit({
              type: "him-result",
              scope,
              ok: !answer.awaitingIntegration,
            });
            return {
              functionResponse: {
                name: c.name ?? "",
                response: answer as unknown as Record<string, unknown>,
              },
            };
          }),
        );
        contents.push({ role: "user", parts: toolParts });
        continue;
      }

      // Text delivered (or none, but no new calls): ends the turn.
      break;
    }
  } catch (err) {
    // Safety net: when the primary Gemini loop fails entirely (every
    // keymesh pool key exhausted/circuit open), regenerates the turn through
    // the @takk/modelchain failover chain (Gemini → xAI Grok,
    // sequential-fallback). No tool-calling — a single-text answer.
    try {
      const prompt = messages
        .map((m) => `${m.role === "user" ? "Usuário" : "NHE"}: ${m.content}`)
        .join("\n\n");
      const fallback = await completeWithFallback({
        system: systemInstruction,
        prompt,
        signal,
      });
      if (fallback) {
        usedFallback = true;
        fallbackModel = fallback.modelId;
        accUsage({
          inputTokens: fallback.inputTokens || approxTokens(prompt),
          outputTokens: fallback.outputTokens || approxTokens(fallback.text),
          cachedInputTokens: 0,
        });
        emit({ type: "nhe-delta", text: fallback.text });
        return finalize(); // the finally block emits turn-end
      }
      // No failover provider configured, or none produced text.
      // Technical detail only in the log; the user sees the friendly message.
      console.error(
        "[NHE] primary model failed and the failover produced no text:",
        err,
      );
      emit({ type: "error", message: NHE_UNAVAILABLE_MESSAGE });
    } catch (fbErr) {
      console.error("[NHE] primary model and failover chain exhausted:", fbErr);
      emit({ type: "error", message: NHE_UNAVAILABLE_MESSAGE });
      return finalize(); // the finally block emits turn-end
    }
  } finally {
    emit({ type: "turn-end", id: turnId });
  }

  return finalize();
}
