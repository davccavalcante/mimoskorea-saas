/**
 * The application's public basePath.
 *
 * In production the SaaS is served under a sub-path of the client's domain
 * (`https://mimoskorea.com.br/saas`), behind Nginx proxying `^~ /saas` to
 * the Node process on port 3003. Next resolves assets, `<Link>`, and
 * `redirect()` on its own when `basePath` is configured, BUT does not touch:
 *
 *   - `fetch()` with an absolute path (the browser resolves it against the host root);
 *   - URLs hand-built from the `origin` (e.g. OAuth `redirect_uri`s).
 *
 * Those two cases need the explicit prefix, and that is why this module
 * exists. The value comes from `NEXT_PUBLIC_BASE_PATH` (same contract as
 * `mimoskorea-shop`), inlined at build time into the client bundle. Empty
 * in development, where the app runs at the `localhost` root.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Prefixes an internal absolute path with the basePath.
 *
 * `withBasePath('/api/nhe')` returns `/api/nhe` in dev and `/saas/api/nhe`
 * in production. Use it whenever the target is resolved by the browser or
 * by an external provider, never in `<Link href>` (Next already prefixes those).
 */
export function withBasePath(path: string): string {
  return `${BASE_PATH}${path}`;
}
