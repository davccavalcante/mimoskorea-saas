import { timingSafeEqualStr } from "@/lib/auth/session";
import { getAccessToken as mlGetAccessToken } from "@/lib/integrations/mercadolivre/oauth";
import {
  extendToken as metaExtendToken,
  persistToken as metaPersistToken,
  readPersistedToken as metaReadToken,
} from "@/lib/integrations/meta/oauth";
import { recordActivity } from "@/lib/state/activity";

/**
 * GET /api/cron/token-refresh
 *
 * Keeps OAuth tokens alive before they expire (avoids the Shopee failure
 * mode where the token expires with nobody renewing it).
 *
 * - Mercado Livre: `getAccessToken()` already rotates the refresh_token and persists.
 * - Meta: re-exchanges the long-lived token via `fb_exchange_token`, renewing
 *   the ~60-day window (the current token expires 2026-07-03; renew before that).
 *
 * The `Authorization: Bearer ${CRON_SECRET}` header is mandatory.
 * Each channel is best-effort; one failing does not take down the other.
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return Response.json(
      { ok: false, error: "CRON_SECRET não configurado" },
      { status: 503 },
    );
  }
  const auth = req.headers.get("authorization") ?? "";
  if (!timingSafeEqualStr(auth, `Bearer ${expected}`)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const results: Record<string, { ok: boolean; detail: string }> = {};

  // Mercado Livre — rotates the refresh_token.
  try {
    await mlGetAccessToken();
    results.mercadolivre = { ok: true, detail: "access_token renovado" };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.mercadolivre = { ok: false, detail: detail.slice(0, 200) };
    await recordActivity({
      kind: "integration.error",
      actor: "cron",
      target: "mercadolivre",
      detail: `token-refresh falhou: ${detail.slice(0, 160)}`,
    }).catch(() => {});
  }

  // Meta: re-extends the long-lived token (renews ~60 days).
  try {
    const current = await metaReadToken();
    if (!current?.access_token) {
      results.meta = { ok: false, detail: "sem token persistido (rode OAuth)" };
    } else {
      const renewed = await metaExtendToken(current.access_token);
      await metaPersistToken(renewed);
      const expiresIn = renewed.expires_at
        ? Math.round((renewed.expires_at - Date.now()) / 86_400_000)
        : null;
      results.meta = {
        ok: true,
        detail: `long-lived renovado${expiresIn !== null ? ` (~${expiresIn}d)` : ""}`,
      };
      await recordActivity({
        kind: "integration.refresh",
        actor: "cron",
        target: "meta",
        detail: results.meta.detail,
      }).catch(() => {});
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.meta = { ok: false, detail: detail.slice(0, 200) };
    await recordActivity({
      kind: "integration.error",
      actor: "cron",
      target: "meta",
      detail: `token-refresh falhou: ${detail.slice(0, 160)}`,
    }).catch(() => {});
  }

  const ok = Object.values(results).some((r) => r.ok);
  return Response.json({ ok, results }, { status: ok ? 200 : 500 });
}
