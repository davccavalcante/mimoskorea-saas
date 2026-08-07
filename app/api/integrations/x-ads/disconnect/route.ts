import { requireApiSession } from "@/lib/auth/guard";
import {
  backToSettings,
  clearChannelToken,
  logIntegrationEvent,
} from "@/lib/integrations/_oauth/helpers";

/**
 * X Ads has no persisted token (keys live in `.env`). The endpoint only
 * records the "disconnect" in the state so the UI reflects the status.
 */
export async function POST(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  try {
    await clearChannelToken("x_ads", "x-ads-token.yaml");
    await logIntegrationEvent(
      "x_ads",
      true,
      "desconectado pelo usuário (status apenas; chaves no .env)",
    );
    return backToSettings(req, "x_ads_disconnected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    return backToSettings(
      req,
      `x_ads_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
