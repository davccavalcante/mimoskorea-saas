/**
 * Signed local session token (HMAC-SHA256), portable across runtimes.
 *
 * Uses Web Crypto (`globalThis.crypto.subtle`) so it works both on the Edge
 * (proxy/middleware) and on Node (Route Handlers, Server Actions, RSC).
 * Avoids `Buffer`/`node:crypto` so it does not break on the Edge.
 *
 * Token format: `<payloadBase64Url>.<hmacBase64Url>`.
 * The secret comes from `AUTH_SESSION_SECRET` (fallback `SUPABASE_JWT_SECRET`).
 */

const textEncoder = new TextEncoder();

export interface SessionPayload {
  email: string;
  role: string;
  /** Sector governing access (absent = global admin/legacy without a sector). */
  sector?: string;
  /** expiry as epoch ms */
  exp: number;
}

function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecodeToString(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64);
}

function sessionSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET ||
    process.env.SUPABASE_JWT_SECRET ||
    "mkd-insecure-dev-secret-change-me"
  );
}

async function hmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function encodeToken(payload: SessionPayload): Promise<string> {
  const payloadPart = b64urlEncode(textEncoder.encode(JSON.stringify(payload)));
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(),
    textEncoder.encode(payloadPart),
  );
  const sig = b64urlEncode(new Uint8Array(sigBuf));
  return `${payloadPart}.${sig}`;
}

export async function verifyToken(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot < 0) return null;
  const payloadPart = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedBuf = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(),
    textEncoder.encode(payloadPart),
  );
  const expected = b64urlEncode(new Uint8Array(expectedBuf));
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const payload = JSON.parse(
      b64urlDecodeToString(payloadPart),
    ) as SessionPayload;
    if (typeof payload.exp !== "number" || payload.exp < Date.now())
      return null;
    if (typeof payload.email !== "string" || typeof payload.role !== "string")
      return null;
    return payload;
  } catch {
    return null;
  }
}
