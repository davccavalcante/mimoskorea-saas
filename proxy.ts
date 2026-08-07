import { type NextRequest, NextResponse } from "next/server";
import { isPathAllowed, sectorHome } from "@/lib/auth/sectors";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { verifyToken } from "@/lib/auth/token";
import { BASE_PATH } from "@/lib/base-path";
import type { Sector } from "@/lib/state/types";

/**
 * Session proxy (Next 16 replacement for `middleware.ts`).
 *
 * Auth boundary for PAGES: only the signed local session (`mkd_session`,
 * HMAC via Web Crypto) grants access. Supabase cookies alone grant NOTHING
 * here — the Edge cannot read `users.yaml`, so approval/sector cannot be
 * verified; every approved login (including the Supabase path) mints the
 * local token, which carries the sector and is verifiable at the Edge.
 * Without it → redirect to /login.
 *
 * `/api/*` is excluded here and protected by `requireApiSession()` in each
 * sensitive handler (see `lib/auth/guard.ts`).
 *
 * Note: if NEITHER Supabase NOR the `.env` admin is configured, this acts
 * as a no-op (local dev without auth) so the first run is not blocked.
 */

const PUBLIC_PATHS = [
  /^\/login/,
  /^\/signup/,
  /^\/forgot/,
  /^\/reset/,
  /^\/api\//,
  /^\/_next\//,
  /^\/favicon\.ico$/,
  /^\/mimoskoreadesign\.svg$/, // favicon asset in public/
  /^\/monitoring/, // Sentry tunnel
];

function authConfigured(): boolean {
  return Boolean(
    process.env.MKD_ADMIN_EMAIL ||
      (process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}

export async function proxy(request: NextRequest) {
  if (!authConfigured()) return NextResponse.next();

  const path = request.nextUrl.pathname;
  if (PUBLIC_PATHS.some((re) => re.test(path))) return NextResponse.next();

  // 1) Local session (`.env` admin or an approved user with a sector in the token).
  const local = await verifyToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  ).catch(() => null);
  if (local) {
    // Sector enforcement: the global admin (`owner`) sees everything; the
    // rest only reach their sector's routes. A missing sector (legacy) does not block.
    if (local.role !== "owner" && local.sector) {
      const sector = local.sector as Sector;
      if (!isPathAllowed(sector, path)) {
        return NextResponse.redirect(
          new URL(`${BASE_PATH}${sectorHome(sector)}`, request.url),
        );
      }
    }
    return NextResponse.next();
  }

  // 2) No local session → login. Supabase cookies alone do NOT grant page
  //    access: approval and sector live in `users.yaml` (unreadable at the
  //    Edge), and every approved login mints the local token above. This
  //    closes the bypass where a pending/rejected user kept valid `sb-`
  //    cookies (e.g. from a password recovery) and browsed unrestricted.
  const loginUrl = new URL(`${BASE_PATH}/login`, request.url);
  loginUrl.searchParams.set("next", path);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
