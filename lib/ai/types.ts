/**
 * Contracts shared between client and server for the AI layer.
 *
 * Architecture:
 *   user ←→ NHE (the only conversational surface, with guardrails)
 *             ↓ single tool: ask_him(question, scope)
 *           HIM (engine with system access; never talks to the user)
 *             ↓ read tools (catalog, sales, ads, etc.)
 *
 * Both run the same Gemini engine (`GEMINI_API_MODEL`); differentiated by
 * system prompt + tool set.
 */

/** Message role in the user-visible timeline (user and NHE only). */
export type ChatRole = "user" | "assistant";

/** Message persisted in the dock history. */
export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
}

/** Events sent via SSE from the server to the client. */
export type NheEvent =
  /** Start of the assistant's (NHE) turn. */
  | { type: "turn-start"; id: string }
  /** Incremental text of the NHE answer to the user. */
  | { type: "nhe-delta"; text: string }
  /** NHE consulting HIM. Useful to show a "consulting the system" status. */
  | { type: "him-query"; scope: HimScope; question: string }
  /** HIM answered the NHE (short summary, optional for debugging). */
  | { type: "him-result"; scope: HimScope; ok: boolean }
  /** End of the turn. */
  | { type: "turn-end"; id: string }
  /** Recoverable error during the turn. */
  | { type: "error"; message: string };

/**
 * Scope of the NHE question to HIM.
 * Maps 1:1 to the SaaS modules so HIM knows which tools to use.
 */
export type HimScope =
  | "catalog"
  | "sales"
  | "marketing"
  | "finance"
  | "logistics"
  | "analytics"
  | "ops"
  | "system";

/** The HIM answer consumed by the NHE (not by the user). */
export interface HimAnswer {
  /** Factual summary in one to three sentences, no persona. */
  summary: string;
  /** Structured data when available. */
  data?: Record<string, unknown> | undefined;
  /** True if no relevant integration answered. */
  awaitingIntegration?: boolean | undefined;
  /** Sources consulted (e.g. "woocommerce.orders", "linx.products"). */
  sources?: string[] | undefined;
  /** Detailed citations (text + origin) backing the answer. */
  citations?: { source: string; quote?: string }[] | undefined;
  /** Suggested next questions for the user. */
  followUpQuestions?: string[] | undefined;
  /** Optional chart specification (rendered by the NHE). */
  charts?:
    | { type: "bar" | "line" | "pie"; title: string; data: unknown }[]
    | undefined;
}

/**
 * Token usage of a single model call (for real cost via @takk/treasury).
 * Mirrors the treasury's `TokenUsage` without coupling the contract to the package.
 */
export interface TokenUsageDelta {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
}

/** Result of one NHE turn — aggregated usage (NHE + HIM sub-calls). */
export interface NheTurnResult {
  /** Model that answered the turn (for pricing/reproducibility). */
  model: string;
  /** Sum of the tokens of all the turn's calls. */
  usage: TokenUsageDelta;
  /** True when the answer came from the xAI Grok failover. */
  usedFallback: boolean;
}

/** Payload accepted by the POST /api/nhe route. */
export interface NheRequest {
  /** Visible message history (user + assistant). */
  messages: ChatMessage[];
  /** Current app route (e.g. "/dashboard") for NHE context. */
  pageContext?: string | undefined;
  /** Stable conversation ID to persist history in yaml. Optional. */
  threadId?: string | undefined;
}
