import {
  type InviteCode,
  inviteCodesFileSchema,
  type Sector,
} from "@/lib/state/types";
import { readYamlSafe, writeYaml } from "@/lib/state/yaml";

/**
 * Sector-bound invite codes.
 *
 * Generated ONLY by the owner (the `.env` global admin) at /ops/teams. A
 * code authorizes the signup of an external email AND pins the sector:
 * whoever uses the code lands in the code's sector (the /signup form
 * selection is ignored), closing the self-select-Administration loophole.
 * Constitution #3: authorization is YAML data (Supabase is auth-only).
 *
 * The pure functions (`inviteCodeStatus`, `isInviteUsable`,
 * `buildInviteCode`) touch no IO and are covered by `invite-codes.test.ts`.
 */

const INVITE_PATH = "invite-codes.yaml";

/** Readable per-sector prefix (the code becomes `PREFIX-XXXXXXXX`). */
export const SECTOR_PREFIX: Record<Sector, string> = {
  marketing: "MKT",
  vendas: "VND",
  analise: "ANL",
  logistica: "LOG",
  administracao: "ADM",
};

// Alphabet without ambiguous characters (0/O, 1/I/L) so codes can be dictated/copied safely.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type InviteCodeStatus = "active" | "expired" | "exhausted" | "revoked";

/** Code state (pure; `now` injectable for tests). */
export function inviteCodeStatus(
  code: InviteCode,
  now: number = Date.now(),
): InviteCodeStatus {
  if (code.revoked) return "revoked";
  if (code.expires_at && new Date(code.expires_at).getTime() <= now)
    return "expired";
  if (code.max_uses != null && code.used_count >= code.max_uses)
    return "exhausted";
  return "active";
}

/** Is a code usable for a NEW signup? (pure) */
export function isInviteUsable(
  code: InviteCode,
  now: number = Date.now(),
): boolean {
  return inviteCodeStatus(code, now) === "active";
}

/** Random segment via Web Crypto (not predictable; runs on Edge + Node). */
function randomSegment(len: number): string {
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  let out = "";
  for (let i = 0; i < len; i++)
    out += ALPHABET[(buf[i] ?? 0) % ALPHABET.length];
  return out;
}

/** Readable sector-bound code, e.g. `MKT-9F3KQ2AB` (pure except the RNG). */
export function buildInviteCode(sector: Sector): string {
  return `${SECTOR_PREFIX[sector]}-${randomSegment(8)}`;
}

export async function readInviteCodes(): Promise<InviteCode[]> {
  const file = await readYamlSafe(INVITE_PATH, inviteCodesFileSchema);
  return file?.codes ?? [];
}

async function writeInviteCodes(codes: InviteCode[]): Promise<void> {
  await writeYaml(INVITE_PATH, { codes }, inviteCodesFileSchema);
}

/** Creates and persists a code. The owner-only gate is enforced in the Server Action. */
export async function createInviteCode(params: {
  sector: Sector;
  createdBy: string;
  label?: string | undefined;
  maxUses?: number | null | undefined;
  expiresAt?: string | null | undefined;
}): Promise<InviteCode> {
  const codes = await readInviteCodes();
  // Uniqueness (collision is unlikely, but the check is cheap).
  let code = buildInviteCode(params.sector);
  while (codes.some((c) => c.code === code))
    code = buildInviteCode(params.sector);

  const entry: InviteCode = {
    code,
    sector: params.sector,
    created_by: params.createdBy.trim().toLowerCase(),
    created_at: new Date().toISOString(),
    used_count: 0,
    used_by: [],
    revoked: false,
    ...(params.label ? { label: params.label.trim() } : {}),
    ...(params.maxUses != null ? { max_uses: params.maxUses } : {}),
    ...(params.expiresAt ? { expires_at: params.expiresAt } : {}),
  };
  codes.unshift(entry);
  await writeInviteCodes(codes);
  return entry;
}

/** Finds a usable code (exact match, case-insensitive, trimmed). */
export async function findUsableInviteCode(
  raw: string,
): Promise<InviteCode | null> {
  const needle = raw.trim().toUpperCase();
  if (!needle) return null;
  const codes = await readInviteCodes();
  const match = codes.find((c) => c.code.toUpperCase() === needle);
  if (!match) return null;
  return isInviteUsable(match) ? match : null;
}

/** Consumes a code at signup (increments usage + records the email). */
export async function consumeInviteCode(
  code: string,
  email: string,
): Promise<void> {
  const needle = code.trim().toUpperCase();
  const target = email.trim().toLowerCase();
  const codes = await readInviteCodes();
  const entry = codes.find((c) => c.code.toUpperCase() === needle);
  if (!entry) return;
  entry.used_count += 1;
  if (!entry.used_by.includes(target)) entry.used_by.push(target);
  await writeInviteCodes(codes);
}

/** Revokes a code (owner-only in the Action). */
export async function revokeInviteCode(code: string): Promise<void> {
  const needle = code.trim().toUpperCase();
  const codes = await readInviteCodes();
  const entry = codes.find((c) => c.code.toUpperCase() === needle);
  if (!entry) throw new Error("Código não encontrado.");
  entry.revoked = true;
  await writeInviteCodes(codes);
}
