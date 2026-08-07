"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getSession } from "@/lib/auth/server";
import { approveUser, changeUserSector, rejectUser } from "@/lib/auth/users";
import { sectorSchema } from "@/lib/state/types";

/**
 * User management actions. RESTRICTED to the global admin (`role === 'owner'`,
 * the `.env` e-mail). Not even the `administracao` sector approves anyone;
 * only the Creator validates and assigns sectors, exactly as requested.
 */
async function requireOwner(): Promise<{ email: string }> {
  const session = await getSession();
  if (session?.role !== "owner") {
    throw new Error("Apenas o administrador global pode gerir usuários.");
  }
  return { email: session.email };
}

const approveSchema = z.object({
  email: z.string().email(),
  sector: sectorSchema,
});

export async function approveUserAction(formData: FormData): Promise<void> {
  const owner = await requireOwner();
  const parsed = approveSchema.safeParse({
    email: formData.get("email"),
    sector: formData.get("sector"),
  });
  if (!parsed.success) throw new Error("Dados inválidos (e-mail/setor).");
  await approveUser(parsed.data.email, parsed.data.sector, owner.email);
  revalidatePath("/settings/users");
}

export async function changeSectorAction(formData: FormData): Promise<void> {
  await requireOwner();
  const parsed = approveSchema.safeParse({
    email: formData.get("email"),
    sector: formData.get("sector"),
  });
  if (!parsed.success) throw new Error("Dados inválidos (e-mail/setor).");
  await changeUserSector(parsed.data.email, parsed.data.sector);
  revalidatePath("/settings/users");
}

export async function rejectUserAction(formData: FormData): Promise<void> {
  await requireOwner();
  const email = z.string().email().safeParse(formData.get("email"));
  if (!email.success) throw new Error("E-mail inválido.");
  await rejectUser(email.data);
  revalidatePath("/settings/users");
}
