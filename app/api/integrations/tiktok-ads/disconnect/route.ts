import { revalidateTag } from "next/cache";
import { requireApiSession } from "@/lib/auth/guard";
import {
  backToSettings,
  clearChannelToken,
  logIntegrationEvent,
} from "@/lib/integrations/_oauth/helpers";

export async function POST(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;
  try {
    await clearChannelToken("tiktok_ads", "tiktok-ads-token.yaml");
    revalidateTag("tiktok-campaigns", "minutes");
    await logIntegrationEvent("tiktok_ads", true, "desconectado pelo usuário");
    return backToSettings(req, "tiktok_ads_disconnected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    return backToSettings(
      req,
      `tiktok_ads_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
