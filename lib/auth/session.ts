import { cookies } from "next/headers";

import { encodeToken, type SessionPayload, verifyToken } from "./token";

/**
 * Local session (signed cookie) — used when the admin logs in with the
 * `.env` credentials (`MKD_ADMIN_EMAIL`/`MKD_ADMIN_PASSWORD`), without
 * depending on the Supabase Auth provider being enabled.
 *
 * Node runtime (Server Actions / Route Handlers / RSC). `proxy.ts` (Edge)
 * verifies the same token through `verifyToken` from `./token`.
 */

export const SESSION_COOKIE = "mkd_session";
const MAX_AGE_S = 60 * 60 * 24 * 7; // 7 days

export async function setLocalSession(
  email: string,
  role: string,
  sector?: string,
): Promise<void> {
  const payload: SessionPayload = {
    email,
    role,
    ...(sector ? { sector } : {}),
    exp: Date.now() + MAX_AGE_S * 1000,
  };
  const token = await encodeToken(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

export async function readLocalSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifyToken(store.get(SESSION_COOKIE)?.value);
}

export async function clearLocalSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/**
 * Checks the bootstrap admin credentials defined in the `.env`.
 * Constant-time comparison on both fields.
 */
export function checkEnvAdmin(email: string, password: string): boolean {
  const adminEmail = process.env.MKD_ADMIN_EMAIL;
  const adminPass = process.env.MKD_ADMIN_PASSWORD;
  if (!adminEmail || !adminPass) return false;
  return (
    timingSafeEqualStr(
      email.trim().toLowerCase(),
      adminEmail.trim().toLowerCase(),
    ) && timingSafeEqualStr(password, adminPass)
  );
}

/**
 * Constant-time string comparison (XOR over char codes). Also used by the
 * cron routes to compare the `Authorization: Bearer` header against
 * `CRON_SECRET` without a timing side channel.
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
