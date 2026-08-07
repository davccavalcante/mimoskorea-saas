import { resolve } from "node:path";

/**
 * Path of the authenticated storageState, shared between `auth.setup.ts`
 * (which produces it) and the protected-route specs (which consume it).
 * Lives in a NON-test module because Playwright forbids a spec importing
 * another spec.
 */
export const STORAGE_STATE = resolve(
  process.cwd(),
  "playwright/.auth/owner.json",
);
