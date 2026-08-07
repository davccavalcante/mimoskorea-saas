import { usersFileSchema } from "@/lib/state/types";
import { readYaml } from "@/lib/state/yaml";

/**
 * MKD allowlist policy.
 *
 * Accepts an email if:
 *   1. The domain matches `MKD_ALLOWED_DOMAIN` (default `mimoskorea.com.br`).
 *   2. OR it is in `data/state/users.yaml`.
 *   3. OR the presented `inviteCode` === the `MKD_INVITE_HASH` env.
 *
 * On a normal login (no code), 1 or 2 suffice. On signup with an external
 * domain, 3 is mandatory.
 */

const DEFAULT_DOMAIN = "mimoskorea.com.br";

export interface AllowlistResult {
  ok: boolean;
  reason?: "invalid_email" | "unauthorized_domain" | "wrong_invite_code";
}

export async function checkAllowlist(
  email: string,
  inviteCode?: string,
): Promise<AllowlistResult> {
  if (!email.includes("@")) return { ok: false, reason: "invalid_email" };
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  const allowedDomain = (
    process.env.MKD_ALLOWED_DOMAIN ?? DEFAULT_DOMAIN
  ).toLowerCase();

  // The bootstrap admin defined in the `.env` is always authorized (any domain).
  const adminEmail = process.env.MKD_ADMIN_EMAIL?.toLowerCase();
  if (adminEmail && email.toLowerCase() === adminEmail) return { ok: true };

  if (domain === allowedDomain) return { ok: true };

  // Try the YAML.
  const file = await readYaml("users.yaml", usersFileSchema).catch(() => null);
  if (file?.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return { ok: true };
  }

  // Try the invite hash.
  const expected = process.env.MKD_INVITE_HASH;
  if (expected && inviteCode && safeEqual(inviteCode, expected))
    return { ok: true };

  return {
    ok: false,
    reason: inviteCode ? "wrong_invite_code" : "unauthorized_domain",
  };
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
