import type { Content, GenerateContentResponse } from "@google/genai";
import { detectLoop } from "@takk/automend";
import { assessHimAnswer } from "./governance/quality";
import {
  ANSWER_TO_NHE,
  executeHimTool,
  getHimToolDeclarations,
} from "./him-tools";
import { getGeminiClient } from "./llm/gemini-pool";
import { HIM_SYSTEM_PROMPT } from "./prompts";
import type { HimAnswer, HimScope, TokenUsageDelta } from "./types";

/** Extracts the token usage from a Gemini response (fields may be missing). */
export function usageOf(response: GenerateContentResponse): TokenUsageDelta {
  const m = response.usageMetadata;
  return {
    inputTokens: m?.promptTokenCount ?? 0,
    outputTokens: m?.candidatesTokenCount ?? 0,
    cachedInputTokens: m?.cachedContentTokenCount ?? 0,
  };
}

const HIM_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
const MAX_TOOL_HOPS = 5;

/**
 * Asks HIM. HIM has access to the system's read tools and runs an internal
 * tool-calling loop. The final answer ALWAYS comes via the `answer_to_nhe`
 * tool, guaranteeing a structured format for the NHE.
 *
 * NHE is the only consumer of this function. It never produces text
 * directly to the user.
 */
export async function askHim(params: {
  scope: HimScope;
  question: string;
  /** Reports the token usage of each internal call (real cost of the turn). */
  onUsage?: ((usage: TokenUsageDelta) => void) | undefined;
}): Promise<HimAnswer> {
  const { scope, question, onUsage } = params;
  const ai = getGeminiClient();

  const contents: Content[] = [
    {
      role: "user",
      parts: [
        {
          text: `Pergunta do NHE.\nEscopo: ${scope}\nPergunta: ${question}\n\nUse as ferramentas necessárias e termine com answer_to_nhe.`,
        },
      ],
    },
  ];

  const sources: string[] = [];

  for (let hop = 0; hop < MAX_TOOL_HOPS; hop++) {
    const response = await ai.models.generateContent({
      model: HIM_MODEL,
      contents,
      config: {
        systemInstruction: HIM_SYSTEM_PROMPT,
        tools: [{ functionDeclarations: getHimToolDeclarations() }],
        temperature: 0.2,
      },
    });
    onUsage?.(usageOf(response));

    const calls = response.functionCalls ?? [];
    if (calls.length === 0) {
      // HIM left the contract (free text). Treated as a safe fallback.
      return {
        summary:
          "Não consegui consultar o sistema agora. Tente novamente em instantes.",
        sources,
      };
    }

    // Looks for answer_to_nhe — ends the loop.
    const answer = calls.find((c) => c.name === ANSWER_TO_NHE.name);
    if (answer) {
      const args = (answer.args ?? {}) as Partial<HimAnswer> & {
        follow_up_questions?: unknown;
      };
      const built: HimAnswer = {
        summary: typeof args.summary === "string" ? args.summary : "",
        data:
          typeof args.data === "object" && args.data !== null
            ? args.data
            : undefined,
        sources:
          Array.isArray(args.sources) && args.sources.length > 0
            ? (args.sources as string[])
            : sources.length > 0
              ? sources
              : undefined,
        citations: Array.isArray(args.citations)
          ? (args.citations as HimAnswer["citations"])
          : undefined,
        followUpQuestions: Array.isArray(args.follow_up_questions)
          ? (args.follow_up_questions as string[])
          : undefined,
        charts: Array.isArray(args.charts)
          ? (args.charts as HimAnswer["charts"])
          : undefined,
        awaitingIntegration:
          typeof args.awaitingIntegration === "boolean"
            ? args.awaitingIntegration
            : undefined,
      };

      // Loop guardrail (@takk/automend): HIM calling the same tool in a
      // circle before answering signals a stuck investigation. Advisory (logs).
      const loop = detectLoop(sources);
      if (loop.looping) {
        console.warn(
          `[him:loop] scope=${scope} tool="${loop.repeated ?? "?"}" repetitions=${loop.count}`,
        );
      }

      // Quality gate (@takk/tribunal): validates the contract before returning to the NHE.
      const quality = await assessHimAnswer(built);
      if (!quality.ok) {
        console.warn(
          `[him:quality] scope=${scope} outcome=${quality.outcome} ${quality.reasons.join(" | ") || "empty summary"}`,
        );
        if (quality.emptySummary) {
          return {
            summary:
              "Não obtive um resultado conclusivo do sistema para essa pergunta. Pode reformular?",
            sources: built.sources,
            ...(built.awaitingIntegration !== undefined
              ? { awaitingIntegration: built.awaitingIntegration }
              : {}),
          };
        }
      }
      return built;
    }

    // Otherwise, runs every requested tool and returns the results.
    // IMPORTANT (Gemini 3 thinking models): re-send the candidate's ORIGINAL
    // content. Rebuilding {functionCall} manually drops the thoughtSignature
    // and the next hop fails with 400 "missing thought_signature".
    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    } else {
      contents.push({
        role: "model",
        parts: calls.map((c) => ({
          functionCall: {
            name: c.name ?? "",
            args: (c.args ?? {}) as Record<string, unknown>,
          },
        })),
      });
    }

    const toolParts = await Promise.all(
      calls.map(async (c) => {
        const name = c.name ?? "";
        sources.push(name);
        const result = await executeHimTool(
          name,
          (c.args ?? {}) as Record<string, unknown>,
        );
        return {
          functionResponse: {
            name,
            response: result as unknown as Record<string, unknown>,
          },
        };
      }),
    );
    contents.push({ role: "user", parts: toolParts });
  }

  return {
    summary:
      "Consulta encerrada por limite de passos. Tente uma pergunta mais específica.",
    sources,
  };
}
