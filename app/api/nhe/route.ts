import { approxTokens, rateLimit, recordAudit } from "@/lib/ai/audit";
import { observeTurn } from "@/lib/ai/governance/behavior";
import { authorizeTurn, recordTurnCost } from "@/lib/ai/governance/cost";
import { appendConversationTurn } from "@/lib/ai/history";
import { runNheTurn } from "@/lib/ai/nhe";
import { traceTurn } from "@/lib/ai/observability/glasshouse";
import type { NheEvent, NheRequest, NheTurnResult } from "@/lib/ai/types";
import { getSession } from "@/lib/auth/server";

// Next 16 with cacheComponents: route handlers are already dynamic by
// default and the runtime is auto-detected from imports (@google/genai -> Node).

/**
 * POST /api/nhe
 *
 * Receives the dock history and returns an SSE stream of NheEvent events.
 * The server is the only bridge allowed between the client and the agents
 * (NHE -> HIM). The Gemini key never leaves the server.
 *
 * A11: requires a session (closes the anonymous cost-DoS vector against
 * Gemini/xAI) and keys the rate limit by the authenticated e-mail
 * (non-spoofable), with IP fallback. Rate limit: 30 msg/min. Audit in
 * data/state/ai-audit/{date}.yaml.
 * Note: the limiter is in-memory (per instance). Distributed requires KV
 * (pending).
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return new Response("unauthorized", { status: 401 });
  }

  let body: NheRequest;
  try {
    body = (await req.json()) as NheRequest;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return new Response("Empty messages", { status: 400 });
  }

  // Rate limit by the authenticated identity (non-spoofable), IP fallback.
  const fwd =
    req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for") ?? "";
  const rateKey = session.email || fwd.split(",")[0]?.trim() || "anon";
  try {
    rateLimit(rateKey);
  } catch {
    return new Response("Rate limit excedido (30 msg/min). Aguarde.", {
      status: 429,
    });
  }

  const startedAt = Date.now();
  const lastUserMsg = [...body.messages]
    .reverse()
    .find((m) => m.role === "user");
  const question = lastUserMsg?.content ?? "";
  const tools_used: string[] = [];
  const toolCalls: { name: string; ok: boolean }[] = [];

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let totalDelta = "";
      let errorMsg: string | null = null;

      const send = (event: NheEvent) => {
        if (event.type === "nhe-delta") totalDelta += event.text;
        if (event.type === "him-query") tools_used.push(`him:${event.scope}`);
        if (event.type === "him-result")
          toolCalls.push({ name: `him:${event.scope}`, ok: event.ok });
        if (event.type === "error") errorMsg = event.message;
        const payload = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      let turnResult: NheTurnResult | null = null;
      try {
        // Cost pre-flight (@takk/treasury): declines gracefully when the turn
        // would breach the per-request or per-day ceiling, spending nothing.
        const gate = await authorizeTurn({ question });
        if (!gate.allowed) {
          errorMsg =
            gate.breachedScope === "day"
              ? `Orçamento diário de IA atingido (gasto hoje ~$${gate.daySpentUsd.toFixed(2)}). Ajuste AI_BUDGET_PER_DAY_USD ou tente novamente amanhã.`
              : "Este pedido excede o teto de custo por requisição. Reformule de forma mais curta.";
          send({ type: "error", message: errorMsg });
        } else {
          // NHE_ENGINE=teleology enables the experimental @teleologyhi-sdk
          // trinity engine (opt-in). Lazy import: the default path does not
          // pay the SDK bundle cost. Default: legacy engine.
          const runTurn =
            process.env.NHE_ENGINE === "teleology"
              ? (await import("@/lib/ai/teleology/engine")).runNheTurnTeleology
              : runNheTurn;
          turnResult = await runTurn({
            messages: body.messages,
            pageContext: body.pageContext,
            emit: send,
            signal: req.signal,
          });
        }
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : "Erro inesperado.";
        send({ type: "error", message: errorMsg });
      } finally {
        controller.close();
        // Best-effort audit + real cost + history; the stream is already closed.
        const model =
          turnResult?.model ??
          process.env.GEMINI_API_MODEL ??
          "gemini-2.5-flash";
        const usage = turnResult?.usage;
        let costUsd: number | undefined;
        let costMicros: number | undefined;
        if (usage && (usage.inputTokens > 0 || usage.outputTokens > 0)) {
          const rec = await recordTurnCost({ usage, model }).catch(() => null);
          if (rec) {
            costUsd = rec.costUsd;
            costMicros = rec.costMicros;
          }
        }
        await recordAudit({
          ts: new Date(startedAt).toISOString(),
          agent: "nhe",
          model,
          question,
          latency_ms: Date.now() - startedAt,
          approx_tokens_in: usage?.inputTokens ?? approxTokens(question),
          approx_tokens_out: usage?.outputTokens ?? approxTokens(totalDelta),
          real_tokens_in: usage?.inputTokens,
          real_tokens_out: usage?.outputTokens,
          cost_usd: costUsd,
          cost_micros: costMicros,
          tools_used,
          ok: !errorMsg,
          error: errorMsg,
        }).catch(() => {});
        // Behavioral observability (@takk/behavioralai): never sees content.
        await observeTurn({
          agentId: turnResult?.usedFallback ? "nhe:xai" : "nhe",
          latencyMs: Date.now() - startedAt,
          costUsd,
          inputTokens: usage?.inputTokens,
          outputTokens: usage?.outputTokens,
          toolCalls,
          finishReason: errorMsg ? "error" : "stop",
          error: Boolean(errorMsg),
          ...(body.threadId ? { taskId: body.threadId } : {}),
        });
        // Structured observability (@takk/glasshouse): span-tree of the turn
        // (NHE -> HIM per scope), failure attribution and mermaid agent-graph
        // -> data/state/ai-traces/{date}.yaml. Best-effort, never sees content.
        await traceTurn({
          agent: turnResult?.usedFallback ? "nhe:xai" : "nhe",
          model,
          startedAt,
          endedAt: Date.now(),
          ...(usage
            ? {
                usage: {
                  inputTokens: usage.inputTokens,
                  outputTokens: usage.outputTokens,
                },
              }
            : {}),
          ...(costUsd !== undefined ? { costUsd } : {}),
          toolCalls,
          error: errorMsg,
        });
        if (body.threadId && totalDelta) {
          appendConversationTurn({
            threadId: body.threadId,
            userEmail: session.email,
            userMessage: question,
            assistantMessage: totalDelta,
            toolsUsed: tools_used,
          }).catch(() => {});
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
