import { createHmac, timingSafeEqual } from "node:crypto";
import { shopeePushPayloadSchema } from "@/lib/integrations/shopee/types";
import { recordActivity } from "@/lib/state/activity";

/**
 * Shopee Push (webhook): receives events from the Open Platform.
 *
 * Required setup in the Shopee console (https://open.shopee.com/console/app/230879):
 *  - Push URL: `https://<host>/api/integrations/shopee/push`
 *  - Push partner key: `SHOPEE_PUSH_PARTNER_KEY` (separate from the normal partner_key)
 *  - Deployment area: Brazil
 *
 * Verification (HMAC-SHA256):
 *   sign = HMAC(push_partner_key, request_url + '|' + raw_body)
 *
 * Response pattern: immediate 200 ack (Shopee retries if it takes > 5s or returns != 200).
 * Heavy events should go to an async queue/job; here we record on the activity feed.
 *
 * Idempotency: key `(shop_id, code, timestamp)`; the caller can dedupe if needed.
 *
 * Common codes:
 *   1=shop authorization, 2=order status, 3=tracking, 4=refund,
 *   5=chat, 6=item update, 7=discount, 10=settlement.
 */

function verifySignature(
  url: string,
  rawBody: string,
  signature: string,
): boolean {
  const key = process.env.SHOPEE_PUSH_PARTNER_KEY;
  if (!key) return false;
  const expected = createHmac("sha256", key)
    .update(`${url}|${rawBody}`)
    .digest("hex");
  // timingSafeEqual requires buffers of the same size.
  if (expected.length !== signature.length) return false;
  try {
    return timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature, "hex"),
    );
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const url = req.url;
  const rawBody = await req.text();
  // A5: the signature may come in `Authorization` OR `x-shopee-signature`
  // depending on the Push version configured in the console (app 230879).
  const signature = (
    req.headers.get("authorization") ||
    req.headers.get("x-shopee-signature") ||
    ""
  ).trim();

  if (!verifySignature(url, rawBody, signature)) {
    await recordActivity({
      kind: "integration.error",
      target: "shopee",
      detail: "push: assinatura inválida",
    }).catch(() => {});
    return Response.json(
      { ok: false, error: "invalid_signature" },
      { status: 401 },
    );
  }

  let payload: ReturnType<typeof shopeePushPayloadSchema.parse>;
  try {
    payload = shopeePushPayloadSchema.parse(JSON.parse(rawBody));
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "invalid_payload",
      },
      { status: 400 },
    );
  }

  // Best-effort log; never block the ack.
  await recordActivity({
    kind: "integration.refresh",
    target: "shopee",
    detail: `push code=${payload.code} shop_id=${payload.shop_id ?? "-"} ts=${payload.timestamp}`,
  }).catch(() => {});

  // Current strategy: immediate ack. Important events (code=2 order_status,
  // code=10 settlement) may trigger an async `syncShopee()` in the future;
  // for now the hourly cron is enough.
  return Response.json({ ok: true });
}
