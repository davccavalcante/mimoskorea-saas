/**
 * Sentry — Node.js runtime (Server Components, Node Route Handlers, Server Actions).
 *
 * Loaded through `instrumentation.ts > register()` when NEXT_RUNTIME === 'nodejs'.
 * Initialization is a no-op if SENTRY_DSN is absent.
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment:
      process.env.SENTRY_ENVIRONMENT ??
      process.env.VERCEL_ENV ??
      process.env.NODE_ENV,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    debug: false,
  });
}
