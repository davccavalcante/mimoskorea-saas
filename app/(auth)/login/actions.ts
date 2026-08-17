"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkAllowlist } from "@/lib/auth/allowlist";
import { translateAuthError } from "@/lib/auth/auth-errors";
import { createSupabaseServerClient } from "@/lib/auth/server";
import { checkEnvAdmin, setLocalSession } from "@/lib/auth/session";
import { getUser, touchLogin } from "@/lib/auth/users";

const formSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  next: z.string().optional(),
});

export async function loginAction(formData: FormData): Promise<void> {
  const parsed = formSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  if (!parsed.success) {
    redirect(`/login?error=${encodeURIComponent("Dados inválidos.")}`);
  }

  const { email, password, next } = parsed.data;

  // 1) Admin bootstrap via `.env`: signed local session, independent of the
  //    Supabase Auth provider being enabled. Primary path of the
  //    single-tenant super-admin.
  if (checkEnvAdmin(email, password)) {
    // Global admin: sector `administracao` (sees everything; the owner bypasses the gate).
    await setLocalSession(email, "owner", "administracao");
    // Records the owner's last login when present in users.yaml (no-op
    // otherwise). Without this the roster showed "never" for the global admin.
    await touchLogin(email).catch(() => {});
    redirect(next ?? "/dashboard");
  }

  // 2) Supabase flow (allowlist before touching Supabase, avoids revealing
  //    via timing whether the user exists in the project).
  const allow = await checkAllowlist(email);
  if (!allow.ok) {
    redirect(
      `/login?error=${encodeURIComponent("E-mail não autorizado para este SaaS.")}`,
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // The UI is pt-BR only: log the raw provider message for diagnostics and
    // render the translated one (never a raw "fetch failed" again).
    console.error("[auth] signInWithPassword failed:", error.message);
    redirect(
      `/login?error=${encodeURIComponent(translateAuthError(error.message))}`,
    );
  }

  // Sector approval (constitution #3: authorization comes from the YAML, not
  // from Supabase). Without admin approval there is no session, even with the
  // right password.
  const record = await getUser(email).catch(() => null);
  if (record?.status !== "approved" || !record.sector) {
    // Drop the Supabase cookies the successful password check just set:
    // an unapproved user must not leave with a live `sb-` session.
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    const msg =
      record?.status === "rejected"
        ? "Acesso recusado pelo administrador."
        : "Cadastro aguardando aprovação do administrador.";
    redirect(`/login?error=${encodeURIComponent(msg)}`);
  }

  // Mints the signed local session carrying the sector (verifiable at the Edge).
  await setLocalSession(record.email, record.role, record.sector);
  await touchLogin(record.email).catch(() => {});
  redirect(next ?? "/dashboard");
}
