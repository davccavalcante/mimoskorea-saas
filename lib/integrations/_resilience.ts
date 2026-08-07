/**
 * Integration resilience — closes the "homemade retry / Shopee hammering" gap.
 *
 * Wraps `@takk/bayesretry` (Bayesian adaptive retry + circuit breaker,
 * zero-dep, edge-safe):
 *  - `withRetry(endpoint, fn)`: in-process retry of idempotent HTTP calls,
 *    with backoff that honours `Retry-After` and does NOT retry permanent
 *    errors (dead token, 401/403). The breaker learns each endpoint's
 *    success probability.
 *  - `runGuarded(endpoint, fn)`: for CRONS — a YAML-PERSISTED breaker. When
 *    the accumulated posterior keeps the circuit open, it SKIPS the call
 *    (stops hammering the provider) until the cooldown; then a probe
 *    re-evaluates. Fixes the `cron/shopee-sync` failing hourly with
 *    `refresh_token_expired`.
 *
 * Note: `run()` always executes the 1st attempt (the breaker only cuts
 * *retries*), which is why `runGuarded` checks the circuit via `shouldRetry`
 * BEFORE calling.
 */
import {
  createRetryPolicy,
  type PosteriorStoreSnapshot,
  type RetryPolicy,
  type RetryPolicyConfig,
  type RunOptions,
} from "@takk/bayesretry";
import { z } from "zod";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
/** Permanent errors: dead token, invalid credential, no permission. */
const PERMANENT =
  /refresh_token_expired|invalid_grant|invalid_token|invalid_refresh|unauthorized|forbidden|\b401\b|\b403\b/i;

function httpStatusOf(err: unknown): number | undefined {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\b(4\d\d|5\d\d)\b/);
  return match ? Number(match[1]) : undefined;
}

/** Default HTTP classifiers for `RetryPolicy.run`. */
export const HTTP_RUN_OPTIONS: RunOptions = {
  retryable: (err) => {
    const msg = err instanceof Error ? err.message : String(err);
    if (PERMANENT.test(msg)) return false;
    const status = httpStatusOf(err);
    if (status === undefined) return true; // rede/timeout/desconhecido → vale tentar
    return RETRYABLE_STATUS.has(status);
  },
  retryAfter: (err) => {
    const msg = err instanceof Error ? err.message : "";
    const match = msg.match(/retry[-\s]?after[:=\s]+(\d+)/i);
    return match ? Number(match[1]) * 1000 : undefined;
  },
  classify: (err) => {
    const status = httpStatusOf(err);
    return status ? `http_${status}` : "network";
  },
};

const POLICY_CONFIG: RetryPolicyConfig = {
  maxAttempts: 3,
  backoff: { baseMs: 500, factor: 2, maxMs: 8_000, jitter: "full" },
  breaker: { openBelow: 0.25, cooldownMs: 6 * 60 * 60 * 1_000, minStrength: 3 },
  decay: { halfLifeMs: 7 * 24 * 60 * 60 * 1_000 },
};

/**
 * Creates a policy with the MKD default config. The optional `seed` makes
 * the sampler deterministic (used in tests); production does not seed (real
 * exploration). Exposed for tests.
 */
export function createResiliencePolicy(seed?: number): RetryPolicy {
  return createRetryPolicy(
    seed !== undefined ? { ...POLICY_CONFIG, seed } : POLICY_CONFIG,
  );
}

let shared: RetryPolicy | null = null;
function sharedPolicy(): RetryPolicy {
  if (!shared) shared = createResiliencePolicy();
  return shared;
}

/** In-process adaptive retry of an idempotent integration HTTP call. */
export function withRetry<T>(
  endpoint: string,
  fn: () => Promise<T>,
  options: RunOptions = HTTP_RUN_OPTIONS,
): Promise<T> {
  return sharedPolicy().run(endpoint, () => fn(), options);
}

export interface PersistedHealth {
  readonly endpoint: string;
  readonly successProbability: number;
  /** Circuit state evaluated against the persisted posterior. */
  readonly circuitOpen: boolean;
}

/**
 * Endpoint health from the PERSISTED snapshot (what the crons write).
 * Evaluates the circuit via `shouldRetry` (a fresh breaker's internal state
 * would always be "closed"; the loaded posterior is the source of truth).
 */
export async function persistedHealth(): Promise<PersistedHealth[]> {
  const policy = createResiliencePolicy();
  const snap = await readYamlSafe(SNAPSHOT_PATH, snapshotSchema);
  if (!snap) return [];
  try {
    policy.load(snap);
  } catch {
    return [];
  }
  return policy.rank().map((h) => {
    const decision = policy.shouldRetry({ endpoint: h.endpoint, attempt: 1 });
    return {
      endpoint: h.endpoint,
      successProbability: h.successProbability,
      circuitOpen: !decision.retry && decision.reason === "circuit-open",
    };
  });
}

// ─── Breaker persistido para crons ────────────────────────────────────────
const SNAPSHOT_PATH = "retry-policy.yaml";
const snapshotSchema = z.custom<PosteriorStoreSnapshot>(
  (v) => v !== null && typeof v === "object",
);

export interface GuardedResult<T> {
  readonly ok: boolean;
  /** True when the circuit was open and the call was skipped (no hammering). */
  readonly skipped: boolean;
  readonly result?: T | undefined;
  readonly error?: string | undefined;
}

/**
 * Runs `fn` under a PERSISTED circuit breaker. Skips when the circuit is
 * open (stops hammering the provider). Best-effort persistence.
 */
export async function runGuarded<T>(
  endpoint: string,
  fn: () => Promise<T>,
  options: RunOptions = HTTP_RUN_OPTIONS,
): Promise<GuardedResult<T>> {
  const policy = createResiliencePolicy();
  const snap = await readYamlSafe(SNAPSHOT_PATH, snapshotSchema);
  if (snap) {
    try {
      policy.load(snap);
    } catch {
      /* incompatible/corrupted snapshot → starts clean */
    }
  }

  // run() always executes the 1st attempt; we check the circuit before that.
  const decision = policy.shouldRetry({ endpoint, attempt: 1 });
  if (!decision.retry && decision.reason === "circuit-open") {
    return { ok: false, skipped: true, error: `circuit-open:${endpoint}` };
  }

  try {
    const result = await policy.run(endpoint, () => fn(), options);
    return { ok: true, skipped: false, result };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      error: err instanceof Error ? err.message : "erro",
    };
  } finally {
    try {
      await writeYaml(SNAPSHOT_PATH, policy.snapshot(), snapshotSchema);
    } catch {
      /* best-effort persistence */
    }
  }
}
