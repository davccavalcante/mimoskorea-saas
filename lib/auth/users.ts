import {
  type Sector,
  type UserEntry,
  usersFileSchema,
} from "@/lib/state/types";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

/**
 * MKD user management (authorization source in `data/state/users.yaml`).
 *
 * Flow: a person signs up choosing a sector -> enters as `pending` with a
 * verification code -> the global admin approves (assigning the actual
 * sector) -> the person starts logging in with the sector that governs
 * their access. The admin can change the sector at any time (the employee
 * who asked for Administration but should only act in Logistics).
 *
 * Supabase holds the identity (email+password) and sends the confirmation
 * email; only authorization lives here (constitution #3).
 */

const USERS_PATH = "users.yaml";

export async function readUsers(): Promise<UserEntry[]> {
  const file = await readYamlSafe(USERS_PATH, usersFileSchema);
  return file?.users ?? [];
}

async function writeUsers(users: UserEntry[]): Promise<void> {
  await writeYaml(USERS_PATH, { users }, usersFileSchema);
}

export async function getUser(email: string): Promise<UserEntry | null> {
  const target = email.trim().toLowerCase();
  const users = await readUsers();
  return users.find((u) => u.email.toLowerCase() === target) ?? null;
}

/** 6-digit verification code via Web Crypto (not predictable). */
function generateCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String((buf[0] ?? 0) % 1_000_000).padStart(6, "0");
}

/** Role derived from the sector (`owner` is exclusive to the `.env` global admin). */
function roleForSector(sector: Sector): UserEntry["role"] {
  return sector === "administracao" ? "admin" : "manager";
}

/**
 * Registers (or re-registers) an access request. Returns the verification
 * code the admin checks. Never approves on its own.
 */
export async function requestAccess(params: {
  email: string;
  requestedSector: Sector;
  invitedBy?: string | undefined;
}): Promise<{ code: string }> {
  const email = params.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const code = generateCode();
  const users = await readUsers();
  const existing = users.find((u) => u.email.toLowerCase() === email);

  if (existing) {
    existing.requested_sector = params.requestedSector;
    existing.verification_code = code;
    existing.requested_at = now;
    // Does not demote an already-approved user; only records a new pending request.
    if (existing.status !== "approved") existing.status = "pending";
  } else {
    users.push({
      email,
      role: "viewer",
      requested_sector: params.requestedSector,
      status: "pending",
      verification_code: code,
      created_at: now,
      requested_at: now,
      ...(params.invitedBy ? { invited_by: params.invitedBy } : {}),
    });
  }
  await writeUsers(users);
  return { code };
}

/**
 * Admits a signup DIRECTLY as approved, with the sector coming from a
 * sector-bound invite code (the owner already authorized it by generating
 * the code). Creates or updates the entry. Used only by the invite-code
 * path in /signup; email confirmation (Supabase) remains the identity gate.
 */
export async function admitViaInvite(params: {
  email: string;
  sector: Sector;
  invitedBy: string;
}): Promise<void> {
  const email = params.email.trim().toLowerCase();
  const invitedBy = params.invitedBy.trim().toLowerCase();
  const now = new Date().toISOString();
  const users = await readUsers();
  const existing = users.find((u) => u.email.toLowerCase() === email);
  const role = roleForSector(params.sector);

  if (existing) {
    // Never demotes the owner (rare case of an already-existing email).
    if (existing.role !== "owner") {
      existing.role = role;
      existing.sector = params.sector;
    }
    existing.status = "approved";
    existing.requested_sector = params.sector;
    existing.approved_at = now;
    existing.approved_by = invitedBy;
    delete existing.verification_code;
  } else {
    users.push({
      email,
      role,
      sector: params.sector,
      requested_sector: params.sector,
      status: "approved",
      created_at: now,
      requested_at: now,
      approved_at: now,
      approved_by: invitedBy,
      invited_by: invitedBy,
    });
  }
  await writeUsers(users);
}

/** Approves a signup, assigning the effective sector (may differ from the request). */
export async function approveUser(
  email: string,
  sector: Sector,
  approvedBy: string,
): Promise<void> {
  const target = email.trim().toLowerCase();
  const users = await readUsers();
  const user = users.find((u) => u.email.toLowerCase() === target);
  if (!user) throw new Error("Usuário não encontrado.");
  user.status = "approved";
  user.sector = sector;
  user.role = roleForSector(sector);
  user.approved_at = new Date().toISOString();
  user.approved_by = approvedBy.trim().toLowerCase();
  delete user.verification_code;
  await writeUsers(users);
}

/** Rejects a pending signup (keeps the record for auditing). */
export async function rejectUser(email: string): Promise<void> {
  const target = email.trim().toLowerCase();
  const users = await readUsers();
  const user = users.find((u) => u.email.toLowerCase() === target);
  if (!user) throw new Error("Usuário não encontrado.");
  user.status = "rejected";
  delete user.sector;
  await writeUsers(users);
}

/** Changes the sector of an already-approved user (admin reassignment). */
export async function changeUserSector(
  email: string,
  sector: Sector,
): Promise<void> {
  const target = email.trim().toLowerCase();
  const users = await readUsers();
  const user = users.find((u) => u.email.toLowerCase() === target);
  if (!user) throw new Error("Usuário não encontrado.");
  if (user.status !== "approved")
    throw new Error("Aprove o usuário antes de atribuir setor.");
  user.sector = sector;
  user.role = roleForSector(sector);
  await writeUsers(users);
}

/** Records the last login (best-effort). */
export async function touchLogin(email: string): Promise<void> {
  const target = email.trim().toLowerCase();
  const users = await readUsers();
  const user = users.find((u) => u.email.toLowerCase() === target);
  if (!user) return;
  user.last_login_at = new Date().toISOString();
  await writeUsers(users);
}
