import { describe, expect, it } from "vitest";
import {
  createResiliencePolicy,
  HTTP_RUN_OPTIONS,
  withRetry,
} from "./_resilience";

const err = (m: string) => new Error(m);

describe("HTTP_RUN_OPTIONS.retryable", () => {
  it("retries transient statuses (429/5xx) and network errors", () => {
    expect(
      HTTP_RUN_OPTIONS.retryable!(err("Shopee 429 /order/get_order_list")),
    ).toBe(true);
    expect(HTTP_RUN_OPTIONS.retryable!(err("WooCommerce 500 on /orders"))).toBe(
      true,
    );
    expect(HTTP_RUN_OPTIONS.retryable!(err("fetch failed"))).toBe(true);
  });

  it("NÃO re-tenta erro permanente (token morto, 4xx auth, 400)", () => {
    expect(
      HTTP_RUN_OPTIONS.retryable!(err("Shopee refresh_token_expired")),
    ).toBe(false);
    expect(
      HTTP_RUN_OPTIONS.retryable!(err("Mercado Livre 401 unauthorized")),
    ).toBe(false);
    expect(HTTP_RUN_OPTIONS.retryable!(err("Meta invalid_grant"))).toBe(false);
    expect(HTTP_RUN_OPTIONS.retryable!(err("Shopee 400 bad request"))).toBe(
      false,
    );
  });
});

describe("HTTP_RUN_OPTIONS.retryAfter", () => {
  it("extrai Retry-After em ms", () => {
    expect(
      HTTP_RUN_OPTIONS.retryAfter!(err("rate limited, Retry-After: 3")),
    ).toBe(3000);
    expect(HTTP_RUN_OPTIONS.retryAfter!(err("sem hint"))).toBeUndefined();
  });
});

describe("withRetry", () => {
  it("does not retry a permanent error (calls fn once)", async () => {
    let calls = 0;
    await expect(
      withRetry("test-permanent", async () => {
        calls += 1;
        throw err("Shopee refresh_token_expired");
      }),
    ).rejects.toThrow("refresh_token_expired");
    expect(calls).toBe(1);
  });

  it("retorna o valor quando fn sucede de primeira (chama fn uma vez)", async () => {
    let calls = 0;
    const result = await withRetry("test-ok", async () => {
      calls += 1;
      return "done";
    });
    expect(result).toBe("done");
    expect(calls).toBe(1);
  });

  it("retries a transient error when history favours the retry", async () => {
    // The retry decision is adaptive (Thompson): on a COLD posterior it is
    // probabilistic. We warm the bucket (endpoint, attempt 1, http_503) —
    // "retrying after a 503 tends to work" — and seed for determinism.
    const policy = createResiliencePolicy(1234);
    for (let i = 0; i < 25; i++) {
      policy.observe(
        { endpoint: "warm", attempt: 1, errorType: "http_503" },
        true,
      );
    }
    let calls = 0;
    const result = await policy.run(
      "warm",
      async () => {
        calls += 1;
        if (calls < 2) throw err("Woo 503 unavailable");
        return "ok";
      },
      HTTP_RUN_OPTIONS,
    );
    expect(result).toBe("ok");
    expect(calls).toBe(2);
  });
});

describe("circuit breaker (mecanismo do runGuarded)", () => {
  it("opens the circuit after accumulated failures", () => {
    const policy = createResiliencePolicy();
    for (let i = 0; i < 20; i++) {
      policy.observe(
        { endpoint: "dead-endpoint", attempt: 1, errorType: "network" },
        false,
      );
    }
    const decision = policy.shouldRetry({
      endpoint: "dead-endpoint",
      attempt: 1,
    });
    expect(decision.retry).toBe(false);
    expect(decision.reason).toBe("circuit-open");
  });

  it("keeps the circuit closed for a healthy endpoint", () => {
    const policy = createResiliencePolicy();
    for (let i = 0; i < 20; i++) {
      policy.observe(
        { endpoint: "healthy", attempt: 1, errorType: "network" },
        true,
      );
    }
    const decision = policy.shouldRetry({ endpoint: "healthy", attempt: 1 });
    expect(decision.reason).not.toBe("circuit-open");
  });

  it("snapshot/load preserves the open circuit (cross-invocation persistence)", () => {
    // Simulates: cron 1 accumulates failures and writes the snapshot; cron 2
    // (new process) loads it and must skip via open circuit, which is what
    // runGuarded does.
    const cron1 = createResiliencePolicy();
    for (let i = 0; i < 20; i++) {
      cron1.observe(
        { endpoint: "shopee-sync", attempt: 1, errorType: "network" },
        false,
      );
    }
    const snapshot = cron1.snapshot();

    const cron2 = createResiliencePolicy();
    cron2.load(snapshot);
    expect(
      cron2.shouldRetry({ endpoint: "shopee-sync", attempt: 1 }).reason,
    ).toBe("circuit-open");
  });
});
