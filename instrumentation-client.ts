/**
 * Sentry — browser runtime.
 *
 * Next.js runs this file automatically on the client (App Router).
 * Initialization is conditional on NEXT_PUBLIC_SENTRY_DSN — without a DSN,
 * Sentry becomes a no-op in the browser too.
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment:
      process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ??
      process.env.NEXT_PUBLIC_VERCEL_ENV ??
      process.env.NODE_ENV,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    // Replays: captured only on error; session sampling at 0 (cost).
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1.0,
    debug: false,
  });
}

/**
 * App Router hook that captures route transitions as spans — recommended
 * by @sentry/nextjs on the client.
 */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
