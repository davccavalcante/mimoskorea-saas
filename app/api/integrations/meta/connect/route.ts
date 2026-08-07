import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/guard";
import { buildAuthorizeUrl } from "@/lib/integrations/meta/oauth";

/**
 * GET /api/integrations/meta/connect
 *
 * Starts the Facebook Login OAuth. Generates a random `state`, stores it in a
 * 10min HttpOnly cookie and redirects to the authorization URL.
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  const state = randomBytes(16).toString("hex");
  const url = buildAuthorizeUrl(state);
  const res = NextResponse.redirect(url);
  res.cookies.set("meta_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}
