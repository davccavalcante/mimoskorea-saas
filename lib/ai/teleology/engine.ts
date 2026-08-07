/**
 * Opt-in NHE engine over the `@teleologyhi-sdk/{maic,him,nhe}` trinity (Phase E).
 *
 * ACTIVATION: `NHE_ENGINE=teleology` in the env. Without the flag, the
 * default path (`lib/ai/nhe.ts`, homegrown) stays untouched — this module
 * is only imported dynamically by the route when the flag is on (the
 * `@anthropic-ai/sdk` the SDK drags in pays no cold-start cost on the
 * default path).
 *
 * Integration decisions (constitution-clean):
 *  - MAIC: `LocalMaic` is fs-hardcoded → we implement `MaicClient` with the
 *    PURE `ReviewPipeline` + audit persisted via `writeYaml` (YAML/Blob).
 *  - HIM (persona): pure `HimHandle.mint()` (no fs) — a keyring from
 *    `MKD_CREATOR_PRIVATE_KEY` (PEM in the env) or ephemeral per process.
 *  - LLM: native Gemini (primary) + Grok (failover) adapters — pure REST,
 *    the Anthropic path is never instantiated.
 *  - Tools: `respond()` does not forward ToolDefs → the `ask_him` pattern
 *    enters via `reAct` reasoning, bridging to the existing `askHim()` (the
 *    internal HIM's read-only tools remain the only data surface).
 *  - `storeDir` points to /tmp: it is the SDK's internal scratch
 *    (per-turn, disposable), NOT business state — durable history stays in
 *    the MKD YAML/Blob and enters via `history`.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { BirthSignatureBuilder, HimHandle } from "@teleologyhi-sdk/him";
import {
  type BehaviorReport,
  CreatorKeyring,
  DEFAULT_RULE_PACK,
  type MaicClient,
  type MaicVerdict,
  ReviewPipeline,
} from "@teleologyhi-sdk/maic";
import {
  GeminiAdapter,
  type GenerateRequest,
  type GenerateResponse,
  GrokAdapter,
  type LlmAdapter,
  Nhe,
  reAct,
  type ChatMessage as SdkChatMessage,
} from "@teleologyhi-sdk/nhe";
import { z } from "zod";
import { askHim } from "@/lib/ai/him";
import { NHE_UNAVAILABLE_MESSAGE } from "@/lib/ai/nhe";
import type {
  ChatMessage,
  HimScope,
  NheEvent,
  NheTurnResult,
  TokenUsageDelta,
} from "@/lib/ai/types";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

const GEMINI_MODEL = process.env.GEMINI_API_MODEL ?? "gemini-2.5-flash";
// Fallback aligned with the modelchain router/provenance/health default.
const XAI_MODEL = process.env.XAI_API_MODEL ?? "grok-4-1-fast-reasoning";

/**
 * Per-turn context: the SSE emitter, the HIM usage accumulator, and the
 * model that actually answered. Carried via AsyncLocalStorage so two
 * simultaneous turns over the singleton `Nhe` never cross-wire events or
 * corrupt each other's usage/provenance.
 */
interface TurnContext {
  emit: (event: NheEvent) => void;
  himUsage: TokenUsageDelta;
  lastModel: string;
}

const turnContext = new AsyncLocalStorage<TurnContext>();

// ─── MAIC: pure MaicClient + YAML audit ────────────────────────────────────
const teleologyAuditSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(
    z.object({
      ts: z.string(),
      action: z.string(),
      verdict: z.string(),
      reason: z.string(),
      audit_id: z.string(),
    }),
  ),
});

async function persistVerdict(
  report: BehaviorReport,
  verdict: MaicVerdict,
): Promise<void> {
  try {
    const date = new Date().toISOString().slice(0, 10);
    const path = `ai-teleology/audit-${date}.yaml`;
    const current = (await readYamlSafe(path, teleologyAuditSchema)) ?? {
      date,
      entries: [],
    };
    current.entries.push({
      ts: new Date().toISOString(),
      action: report.actionKind,
      verdict: verdict.kind,
      reason: verdict.reasonSummary,
      audit_id: verdict.auditId,
    });
    if (current.entries.length > 500)
      current.entries.splice(0, current.entries.length - 500);
    await writeYaml(path, current, teleologyAuditSchema);
  } catch {
    /* audit is best-effort */
  }
}

/** The MKD MaicClient: pure decision (ReviewPipeline) + own persistence. */
function createMkdMaicClient(): MaicClient {
  const pipeline = new ReviewPipeline([DEFAULT_RULE_PACK]);
  let counter = 0;
  return {
    async reviewBehavior(report) {
      const auditId = `mkd-${Date.now().toString(36)}-${(counter++).toString(36)}`;
      const verdict = pipeline.review(report, auditId);
      await persistVerdict(report, verdict);
      return verdict;
    },
    async getNheStatus() {
      return "active";
    },
    async listPendingInductions() {
      return [];
    },
    async consumeInduction() {
      throw new Error("inductions are not supported by the MKD MaicClient");
    },
  };
}

// ─── HIM: persona minted without fs ────────────────────────────────────────
function createMkdHim(): HimHandle {
  const pem = process.env.MKD_CREATOR_PRIVATE_KEY;
  const keyring = pem
    ? CreatorKeyring.fromEnv("MKD_CREATOR_PRIVATE_KEY")
    : CreatorKeyring.generate();
  const birth = BirthSignatureBuilder.now()
    .withHimId("him-mkd-nhe")
    .withPrimaryArchetype("virgo-sun")
    .withNotes(
      "NHE do painel MKD SaaS — assistente omnichannel de varejo (Mimos Korea Design).",
    )
    .buildWithIdentity();
  // mint verifies the signature over the WHOLE birth object (not the
  // signBirthSignature subset) — validated by a real smoke.
  const signature = keyring.sign(birth, 1);
  return HimHandle.mint(birth, signature, keyring.publicKey(), []);
}

// ─── LLM: Gemini→Grok failover as a single LlmAdapter ─────────────────────
class MkdFailoverAdapter implements LlmAdapter {
  readonly id = "mkd-gemini-grok";
  readonly supportsStreaming = false;
  private readonly gemini: GeminiAdapter;
  private readonly grok: GrokAdapter | null;
  /** The last provider that answered (for pricing/reproducibility). */
  lastModel: string = GEMINI_MODEL;

  constructor() {
    // High budget: "thinking" models (e.g. gemini-3-flash-preview) spend
    // reasoning tokens before the visible text — 1024 (the default) truncates.
    this.gemini = new GeminiAdapter({
      model: GEMINI_MODEL,
      defaultMaxOutputTokens: 8192,
    });
    this.grok = process.env.XAI_API_KEY
      ? new GrokAdapter({ model: XAI_MODEL, defaultMaxOutputTokens: 4096 })
      : null;
  }

  async generate(req: GenerateRequest): Promise<GenerateResponse> {
    // Provenance is recorded on the CURRENT turn's context (never only on
    // the shared adapter field, which concurrent turns would overwrite).
    const ctx = turnContext.getStore();
    let geminiError: unknown;
    try {
      const out = await this.gemini.generate(req);
      this.lastModel = GEMINI_MODEL;
      if (ctx) ctx.lastModel = GEMINI_MODEL;
      return out;
    } catch (err) {
      geminiError = err;
      console.warn(
        `[teleology:failover] Gemini failed, trying Grok: ${err instanceof Error ? err.message.slice(0, 200) : err}`,
      );
      if (!this.grok) throw err;
    }
    try {
      const out = await this.grok!.generate(req);
      this.lastModel = XAI_MODEL;
      if (ctx) ctx.lastModel = XAI_MODEL;
      return out;
    } catch (grokErr) {
      // Preserves the original cause; the Grok error alone masks Gemini's.
      const g =
        geminiError instanceof Error
          ? geminiError.message.slice(0, 300)
          : String(geminiError);
      const x =
        grokErr instanceof Error
          ? grokErr.message.slice(0, 300)
          : String(grokErr);
      throw new Error(
        `Gemini and Grok both failed. Gemini: ${g} | Grok: ${x}`,
        {
          cause: grokErr,
        },
      );
    }
  }
}

// ─── NHE singleton ─────────────────────────────────────────────────────────
interface TeleologyRuntime {
  nhe: Nhe;
  adapter: MkdFailoverAdapter;
}

let runtime: TeleologyRuntime | null = null;

function getRuntime(): TeleologyRuntime {
  if (runtime) return runtime;
  const adapter = new MkdFailoverAdapter();
  const state: TeleologyRuntime = { adapter } as TeleologyRuntime;

  const nhe = new Nhe({
    himHandle: createMkdHim(),
    maicClient: createMkdMaicClient(),
    llmAdapter: adapter,
    nheId: "nhe-mkd",
    // The SDK's internal scratch (per-turn, disposable). NOT business
    // state — durable history lives in the YAML/Blob and enters via `history`.
    storeDir: "/tmp/mkd-nhe-store",
    operatorContext: {
      domain:
        "Painel SaaS interno da Mimos Korea Design (varejo omnichannel BR: Linx, WooCommerce, Mercado Livre, Shopee, Meta/Google/TikTok Ads). Dados factuais SEMPRE via ferramenta ask_him.",
      language: "pt-BR",
      register: "warm",
      mode: "domain-employed",
      verbosity: "balanced",
      surfaceName: "NHE",
    },
    reasoning: reAct({
      maxSteps: 4,
      // IMPORTANT: systemPrefix REPLACES the SDK's default ReAct grammar.
      // A SHORT, grammar-dominant prompt — the full NHE_SYSTEM_PROMPT (which
      // instructs native function-calling) dilutes the textual grammar and
      // the model hallucinates numbers without calling the tool (seen in
      // the E.3 smokes).
      systemPrefix: [
        "# Protocolo de resposta (OBRIGATÓRIO, sem exceção)",
        "Você NÃO tem nenhum dado do sistema em memória (SKUs, vendas, pedidos,",
        "ROAS, estoque, integrações). Para QUALQUER pergunta que envolva dados,",
        "sua resposta deve conter APENAS:",
        "Thought: <uma linha>",
        'Action: ask_him[{"scope":"<catalog|sales|marketing|finance|logistics|analytics|ops|system>","question":"<pergunta factual em português>"}]',
        "",
        'Após receber "Observation:", se precisar de mais dados, faça outra Action.',
        "Para encerrar (SEMPRE neste formato):",
        "Thought: <uma linha>",
        "Answer: <resposta final em português, máx 4 linhas, baseada APENAS nas Observations>",
        "",
        "PROIBIDO: produzir Answer com números que não vieram de uma Observation.",
        "Sem Observation com o dado → Answer deve dizer que não conseguiu consultar.",
        "Perguntas conversacionais (saudação, ajuda) podem ir direto para Answer.",
      ].join("\n"),
      tools: {
        ask_him: async (args: string) => {
          // Everything turn-scoped comes from the AsyncLocalStorage context;
          // the singleton never holds per-turn state.
          const ctx = turnContext.getStore();
          let scope: HimScope = "system";
          let question = args;
          try {
            const parsed = JSON.parse(args) as {
              scope?: string;
              question?: string;
            };
            if (parsed.scope) scope = parsed.scope as HimScope;
            if (parsed.question) question = parsed.question;
          } catch {
            /* free-text args → direct question under the system scope */
          }
          ctx?.emit({ type: "him-query", scope, question });
          try {
            const answer = await askHim({
              scope,
              question,
              onUsage: (u) => {
                if (!ctx) return;
                ctx.himUsage.inputTokens += u.inputTokens;
                ctx.himUsage.outputTokens += u.outputTokens;
                ctx.himUsage.cachedInputTokens += u.cachedInputTokens;
              },
            });
            ctx?.emit({
              type: "him-result",
              scope,
              ok: !answer.awaitingIntegration,
            });
            return JSON.stringify(answer);
          } catch (err) {
            const msg =
              err instanceof Error ? err.message.slice(0, 300) : "erro";
            console.warn(`[teleology:ask_him] scope=${scope} failed: ${msg}`);
            ctx?.emit({ type: "him-result", scope, ok: false });
            return JSON.stringify({
              summary: `Falha temporária ao consultar o sistema (${msg.slice(0, 120)}). Informe o usuário e sugira tentar novamente.`,
              awaitingIntegration: false,
            });
          }
        },
      },
    }),
  });

  state.nhe = nhe;
  runtime = state;
  return runtime;
}

// ─── Turn (same interface as the legacy runNheTurn) ────────────────────────
export async function runNheTurnTeleology(params: {
  messages: ChatMessage[];
  pageContext?: string | undefined;
  emit: (event: NheEvent) => void;
  signal?: AbortSignal | undefined;
}): Promise<NheTurnResult> {
  const { messages, pageContext, emit } = params;
  const rt = getRuntime();

  // Turn-scoped state (emitter, HIM usage, provenance) lives in the
  // AsyncLocalStorage context: concurrent turns over the singleton `Nhe`
  // cannot cross-wire events or corrupt each other's numbers.
  const ctx: TurnContext = {
    emit,
    himUsage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 },
    lastModel: GEMINI_MODEL,
  };

  const turnId = crypto.randomUUID();
  emit({ type: "turn-start", id: turnId });

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const userPrompt = pageContext
    ? `${lastUser?.content ?? ""}\n\n(Contexto: usuário está na rota ${pageContext}.)`
    : (lastUser?.content ?? "");
  const history: SdkChatMessage[] = messages
    .slice(0, lastUser ? messages.lastIndexOf(lastUser) : messages.length)
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.content,
    }));

  let usage: TokenUsageDelta = {
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
  };
  try {
    const out = await turnContext.run(ctx, () =>
      rt.nhe.respond({ userPrompt, history }),
    );
    // respond() is not streaming: we deliver the final text as a single delta.
    if (out.text) emit({ type: "nhe-delta", text: out.text });
    if (out.kind === "refused") {
      // Governance refusal: the technical verdict stays in the server log;
      // the chat bubble never exposes internal component names.
      console.warn(
        `[teleology] governance refused the turn (${out.postReviewVerdict.kind}): ${out.postReviewVerdict.reasonSummary}`,
      );
      emit({
        type: "error",
        message:
          "O assistente não pôde concluir esta ação por política de segurança. Reformule o pedido e tente novamente.",
      });
    }
    usage = {
      inputTokens: out.tokens.in + ctx.himUsage.inputTokens,
      outputTokens: out.tokens.out + ctx.himUsage.outputTokens,
      cachedInputTokens: ctx.himUsage.cachedInputTokens,
    };
  } catch (err) {
    // Same graceful-degradation contract as the legacy engine: the raw
    // error (provider/model/HTTP detail) stays server-side only.
    console.error(
      `[teleology] turn failed: ${err instanceof Error ? err.message.slice(0, 300) : err}`,
    );
    emit({ type: "error", message: NHE_UNAVAILABLE_MESSAGE });
  } finally {
    emit({ type: "turn-end", id: turnId });
  }

  return {
    model: ctx.lastModel,
    usage,
    usedFallback: ctx.lastModel !== GEMINI_MODEL,
  };
}
