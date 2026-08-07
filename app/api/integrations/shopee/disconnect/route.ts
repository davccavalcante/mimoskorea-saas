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
    await clearChannelToken("shopee", "shopee-token.yaml");
    revalidateTag("shopee-orders", "minutes");
    await logIntegrationEvent("shopee", true, "desconectado pelo usuário");
    return backToSettings(req, "shopee_disconnected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    return backToSettings(
      req,
      `shopee_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
