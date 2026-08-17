"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { translateAuthError } from "@/lib/auth/auth-errors";
import { createSupabaseServerClient } from "@/lib/auth/server";
import { setLocalSession } from "@/lib/auth/session";
import { getUser, touchLogin } from "@/lib/auth/users";

const formSchema = z
  .object({
    password: z.string().min(8),
    confirm: z.string().min(8),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Senhas não conferem.",
    path: ["confirm"],
  });

export async function resetAction(formData: FormData): Promise<void> {
  const parsed = formSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Senha inválida.";
    redirect(`/reset?error=${encodeURIComponent(msg)}`);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    console.error("[auth] updateUser failed:", error.message);
    redirect(
      `/reset?error=${encodeURIComponent(translateAuthError(error.message))}`,
    );
  }

  // Authorization comes from `users.yaml`, never from the Supabase session
  // (constitution #3). Mirror the login flow: only an approved record with a
  // sector (or the global admin) gets the signed local session the proxy
  // trusts; anyone else has the recovery session dropped and returns to
  // /login — the password change stands, access still waits for approval.
  const { data: userData } = await supabase.auth.getUser();
  const email = userData.user?.email;
  const record = email ? await getUser(email).catch(() => null) : null;

  if (email && record?.role === "owner") {
    await setLocalSession(email, "owner", "administracao");
    await touchLogin(email).catch(() => {});
    redirect("/dashboard");
  }
  if (record?.status === "approved" && record.sector) {
    await setLocalSession(record.email, record.role, record.sector);
    await touchLogin(record.email).catch(() => {});
    redirect("/dashboard");
  }

  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  const msg =
    record?.status === "rejected"
      ? "Acesso recusado pelo administrador."
      : "Senha alterada. Seu cadastro aguarda aprovação do administrador.";
  redirect(`/login?error=${encodeURIComponent(msg)}`);
}
