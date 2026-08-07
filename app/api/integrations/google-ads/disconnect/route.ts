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
    await clearChannelToken("google_ads", "google-ads-token.yaml");
    revalidateTag("google-ads-campaigns", "minutes");
    await logIntegrationEvent("google_ads", true, "desconectado pelo usuário");
    return backToSettings(req, "google_ads_disconnected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    return backToSettings(
      req,
      `google_ads_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
