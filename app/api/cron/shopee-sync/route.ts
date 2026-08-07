import { timingSafeEqualStr } from "@/lib/auth/session";
import { runGuarded } from "@/lib/integrations/_resilience";
import { syncShopee } from "@/lib/integrations/shopee/sync";

// GET /api/cron/shopee-sync
//
// Triggered by Vercel Cron (vercel.json: schedule "0 H * * *", top of the hour).
// The `Authorization: Bearer ${CRON_SECRET}` header is required; without it, 401.
//
// Pipeline in `lib/integrations/shopee/sync.ts`:
//  - refresh the token when needed,
//  - get_item_list + get_item_base_info -> `data/state/shopee/products.yaml`,
//  - get_order_list (15d) + get_order_detail -> `data/state/shopee/orders.yaml`,
//  - upsert `integrations.yaml` shopee.status=connected.
//
// Resilience (@takk/bayesretry): `runGuarded` keeps a PERSISTED circuit
// breaker. When the token is dead and the sync fails hourly, the circuit
// opens and the next runs SKIP the call, no longer hammering Shopee until
// the cooldown (6h), when a probe re-evaluates. Fixes the documented
// `refresh_token_expired` failure mode (human action: Shopee re-OAuth).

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

  // fn must THROW on failure so the breaker learns (syncShopee returns ok:false).
  const guarded = await runGuarded("shopee-sync", async () => {
    const r = await syncShopee();
    if (!r.ok) throw new Error(r.error ?? "shopee sync falhou");
    return r;
  });

  if (guarded.skipped) {
    // Circuit open: we do not hammer Shopee. 200 so the cron does not retry.
    return Response.json(
      { ok: false, skipped: true, reason: guarded.error ?? "circuit-open" },
      { status: 200 },
    );
  }
  if (!guarded.ok || !guarded.result) {
    return Response.json(
      { ok: false, error: guarded.error ?? "erro" },
      { status: 500 },
    );
  }
  return Response.json(guarded.result);
}
