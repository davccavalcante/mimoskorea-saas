"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/auth/server";
import { clearLocalSession } from "@/lib/auth/session";

/**
 * Ends the session (local + Supabase) and returns to /login.
 */
export async function logoutAction(): Promise<void> {
  await clearLocalSession().catch(() => {});

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // signOut is best-effort; we still redirect
    }
  }
  redirect("/login");
}
