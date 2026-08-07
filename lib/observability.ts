/**
 * Best-effort error capture (A12): logs to the console and, if the Sentry
 * server is configured, sends it there too. Never throws — use in catches
 * of critical state writes that used to be swallowed silently.
 */
export async function captureError(
  err: unknown,
  context?: Record<string, unknown>,
): Promise<void> {
  const message = err instanceof Error ? err.message : String(err);
  console.error("[captureError]", message, context ?? "");
  if (!process.env.SENTRY_DSN) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(err, context ? { extra: context } : undefined);
  } catch {
    // Sentry unavailable — the console.error above already recorded it.
  }
}
