"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createInviteCode, revokeInviteCode } from "@/lib/auth/invite-codes";
import { getSession } from "@/lib/auth/server";
import { sectorSchema } from "@/lib/state/types";

/**
 * Invite code generation and management: EXCLUSIVE to the owner (the SaaS
 * owner, the `.env` e-mail, role `owner`). Not even the `administracao`
 * sector generates codes; only the Creator decides which sector each code
 * unlocks, exactly as requested.
 */
async function requireOwner(): Promise<{ email: string }> {
  const session = await getSession();
  if (session?.role !== "owner") {
    throw new Error(
      "Apenas o dono do SaaS (admin global) gera códigos de convite.",
    );
  }
  return { email: session.email };
}

const createSchema = z.object({
  sector: sectorSchema,
  label: z.string().trim().max(80).optional(),
  max_uses: z.coerce.number().int().positive().max(9999).optional(),
  expires_days: z.coerce.number().int().positive().max(365).optional(),
});

export async function createInviteCodeAction(
  formData: FormData,
): Promise<void> {
  const owner = await requireOwner();
  const parsed = createSchema.safeParse({
    sector: formData.get("sector"),
    label: (formData.get("label") as string) || undefined,
    max_uses: (formData.get("max_uses") as string) || undefined,
    expires_days: (formData.get("expires_days") as string) || undefined,
  });
  if (!parsed.success)
    throw new Error("Dados inválidos (setor é obrigatório).");

  const expiresAt =
    parsed.data.expires_days != null
      ? new Date(
          Date.now() + parsed.data.expires_days * 86_400_000,
        ).toISOString()
      : null;

  await createInviteCode({
    sector: parsed.data.sector,
    createdBy: owner.email,
    label: parsed.data.label,
    maxUses: parsed.data.max_uses ?? null,
    expiresAt,
  });
  revalidatePath("/ops/teams");
}

export async function revokeInviteCodeAction(
  formData: FormData,
): Promise<void> {
  await requireOwner();
  const code = z.string().min(4).safeParse(formData.get("code"));
  if (!code.success) throw new Error("Código inválido.");
  await revokeInviteCode(code.data);
  revalidatePath("/ops/teams");
}
