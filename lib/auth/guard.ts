import { BASE_PATH } from "@/lib/base-path";
import { isApiPathAllowed } from "./sectors";
import { type AuthUser, getSession } from "./server";

/**
 * Authentication + sector gate for `/api/*` Route Handlers.
 *
 * `proxy.ts` (Edge) protects the PAGES but excludes `/api/*` from the
 * matcher — so every sensitive handler (export, PII, state writes) must
 * call `requireApiSession(req)` and return the 401/403 `response` when
 * blocked. Passing the request enables the sector check (mirroring the
 * page map in `sectors.ts`); the owner and `administracao` pass everything.
 *
 * Usage:
 *   const gate = await requireApiSession(req)
 *   if (!gate.ok) return gate.response
 *   // ... gate.user available
 */
export type ApiGate =
  | { ok: true; user: AuthUser }
  | { ok: false; response: Response };

export async function requireApiSession(req?: Request): Promise<ApiGate> {
  const user = await getSession();
  if (!user) {
    return {
      ok: false,
      response: Response.json(
        { ok: false, error: "unauthorized" },
        { status: 401 },
      ),
    };
  }

  // Sector enforcement for the data APIs. A session without a sector
  // (legacy token) is not blocked — same tolerance as the page proxy.
  if (
    req &&
    user.role !== "owner" &&
    user.sector &&
    user.sector !== "administracao"
  ) {
    let path = new URL(req.url).pathname;
    if (BASE_PATH && path.startsWith(BASE_PATH)) {
      path = path.slice(BASE_PATH.length);
    }
    if (!isApiPathAllowed(user.sector, path)) {
      return {
        ok: false,
        response: Response.json(
          { ok: false, error: "forbidden" },
          { status: 403 },
        ),
      };
    }
  }
  return { ok: true, user };
}
