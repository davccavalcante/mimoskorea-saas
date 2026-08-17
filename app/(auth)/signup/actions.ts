"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkAllowlist } from "@/lib/auth/allowlist";
import { translateAuthError } from "@/lib/auth/auth-errors";
import {
  consumeInviteCode,
  findUsableInviteCode,
} from "@/lib/auth/invite-codes";
import { createSupabaseServerClient } from "@/lib/auth/server";
import { admitViaInvite, requestAccess } from "@/lib/auth/users";
import { sectorSchema } from "@/lib/state/types";

const formSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  sector: sectorSchema,
  invite_code: z.string().optional(),
});

export async function signupAction(formData: FormData): Promise<void> {
  const parsed = formSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    sector: formData.get("sector"),
    invite_code: formData.get("invite_code") || undefined,
  });
  if (!parsed.success) {
    redirect(
      `/signup?error=${encodeURIComponent("Dados inválidos (verifique o setor).")}`,
    );
  }

  const email = parsed.data.email;
  const rawCode = parsed.data.invite_code;

  // 1. SECTOR-BOUND invite code (safe path): pins the sector and
  //    AUTO-APPROVES (the owner already authorized when generating the code).
  //    The form's sector selection is IGNORED, closing the loophole of
  //    self-selecting Administration.
  const boundCode = rawCode ? await findUsableInviteCode(rawCode) : null;
  if (boundCode) {
    await admitViaInvite({
      email,
      sector: boundCode.sector,
      invitedBy: boundCode.created_by,
    }).catch(() => {});
    await consumeInviteCode(boundCode.code, email).catch(() => {});
  } else {
    // 2. Fallback: internal domain (mimoskorea.com.br) / user already in the
    //    YAML / legacy global hash (MKD_INVITE_HASH). Here the person REQUESTS
    //    a sector and the global admin approves later (old flow, kept).
    const allow = await checkAllowlist(email, rawCode);
    if (!allow.ok) {
      const msg =
        allow.reason === "wrong_invite_code"
          ? "Invite code inválido ou expirado."
          : "E-mail externo: forneça um invite code.";
      redirect(`/signup?error=${encodeURIComponent(msg)}`);
    }
    await requestAccess({
      email,
      requestedSector: parsed.data.sector,
    }).catch(() => {});
  }

  // Creates the identity in Supabase (sends the native confirmation e-mail).
  // Any failure here is surfaced honestly: without the Supabase identity the
  // person cannot log in and no confirmation e-mail went out, so pretending
  // success would strand the user (this happened in production when the
  // provider was unreachable). The `redirect` stays OUTSIDE the try (it must
  // not be swallowed by the catch).
  let supabaseError: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signUp({
      email,
      password: parsed.data.password,
    });
    if (error) supabaseError = error.message;
  } catch (err) {
    // Supabase unreachable (network/DNS): the YAML authorization is already
    // recorded, but the identity was NOT created — report it, do not fake
    // success.
    supabaseError = err instanceof Error ? err.message : "fetch failed";
  }
  if (supabaseError) {
    console.error("[auth] signUp failed:", supabaseError);
    redirect(
      `/signup?error=${encodeURIComponent(translateAuthError(supabaseError))}`,
    );
  }
  redirect(boundCode ? "/signup?sent=1&approved=1" : "/signup?sent=1");
}
