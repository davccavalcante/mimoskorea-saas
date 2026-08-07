import { withSentryConfig } from "@sentry/nextjs";

/**
 * Production basePath.
 *
 * The SaaS is served under `https://mimoskorea.com.br/saas` (Nginx proxies
 * `^~ /saas` to the Node process on 3003). The deploy exports
 * `NEXT_PUBLIC_BASE_PATH=/saas` before the build; in development the
 * variable is absent and the app runs at the `localhost` root. Same
 * contract as `mimoskorea-shop`.
 *
 * ATTENTION: `basePath` can only be applied at build time. Changing the
 * value requires a rebuild, not just a process restart.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  ...(basePath ? { basePath } : {}),
  images: {
    unoptimized: true,
  },
};

/**
 * Sentry config wrapper.
 *
 * When SENTRY_DSN is not present, we export the plain `nextConfig` — the
 * `withSentryConfig` wrapper injects sourcemap-upload plugins that depend
 * on SENTRY_AUTH_TOKEN/org/project, so we only wrap when there is real
 * intent to use Sentry.
 */
const sentryEnabled = Boolean(
  process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
);

const sentryBuildOptions = {
  // Org/project are only needed for sourcemap upload at build time.
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  // Silences plugin logs locally; in CI they are useful.
  silent: !process.env.CI,
  // Skips upload in any environment without a token — avoids breaking local builds.
  dryRun: !process.env.SENTRY_AUTH_TOKEN,
  // Keeps sourcemaps out of the public bundle.
  hideSourceMaps: true,
  // Tunnel to bypass ad-blockers in production (internal proxy route).
  tunnelRoute: "/monitoring",
};

export default sentryEnabled
  ? withSentryConfig(nextConfig, sentryBuildOptions)
  : nextConfig;
