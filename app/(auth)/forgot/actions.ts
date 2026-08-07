"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/auth/server";
import { withBasePath } from "@/lib/base-path";

const formSchema = z.object({ email: z.string().email() });

export async function forgotAction(formData: FormData): Promise<void> {
  const parsed = formSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    redirect(`/forgot?error=${encodeURIComponent("E-mail inválido.")}`);
  }

  const supabase = await createSupabaseServerClient();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  // The recovery link is resolved by the BROWSER against the public origin,
  // so it needs the explicit basePath (`/saas` in production) — Next only
  // auto-prefixes <Link> and redirect(), never hand-built absolute URLs.
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}${withBasePath("/reset")}`,
  });

  redirect("/forgot?sent=1");
}
