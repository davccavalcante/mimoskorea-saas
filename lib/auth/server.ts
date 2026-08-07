import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Sector } from "@/lib/state/types";
import { readLocalSession } from "./session";
import { getUser } from "./users";

export interface AuthUser {
  email: string;
  role: string;
  /** Sector governing access; absent for the global admin (sees everything). */
  sector?: Sector;
  source: "local" | "supabase";
}

/**
 * Unified session. Prioritizes the local session (`.env` admin, signed
 * cookie), falls back to Supabase when configured. Never throws — returns
 * `null` without a session.
 *
 * It is the trust boundary for Route Handlers and Server Components.
 */
export async function getSession(): Promise<AuthUser | null> {
  const local = await readLocalSession().catch(() => null);
  if (local) {
    return {
      email: local.email,
      role: local.role,
      ...(local.sector ? { sector: local.sector as Sector } : {}),
      source: "local",
    };
  }

  if (!supabaseConfigured()) return null;
  // Only touches Supabase when one of its session cookies (`sb-`) exists —
  // avoids an unnecessary network call for local-admin users or anonymous visitors.
  const cookieStore = await cookies();
  const hasSupabaseCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-"));
  if (!hasSupabaseCookie) return null;

  const user = await getCurrentUser().catch(() => null);
  if (user?.email) {
    // The authoritative authorization comes from the YAML (Supabase is
    // identity only). A Supabase session without an approved record with a
    // sector grants NOTHING: pending/rejected users stay locked out even
    // with valid `sb-` cookies (e.g. left over from a password recovery),
    // mirroring the login flow's approval gate.
    const record = await getUser(user.email).catch(() => null);
    if (record?.status !== "approved" || !record.sector) return null;
    return {
      email: record.email,
      role: record.role,
      sector: record.sector,
      source: "supabase",
    };
  }
  return null;
}

function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/**
 * Supabase client for Server Components / Route Handlers / Server Actions.
 * Always reads/writes the current request's session cookies.
 */
export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured.");
  }

  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // setAll can fail in pure Server Components — expected when
          // called outside a Route Handler/Action.
        }
      },
    },
  });
}

export async function getCurrentUser() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}
