/**
 * Next.js instrumentation hook.
 *
 * Runs once per process, before the app serves traffic. Loads the Sentry
 * config specific to the active runtime (Node.js or Edge). Both configs are
 * no-ops if SENTRY_DSN is not set.
 *
 * Docs: https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

/**
 * App Router request error capture (Server Components, Route Handlers,
 * Server Actions). Re-exports the @sentry/nextjs helper so Next.js finds
 * `onRequestError` in the instrumentation.
 */
export { captureRequestError as onRequestError } from "@sentry/nextjs";
