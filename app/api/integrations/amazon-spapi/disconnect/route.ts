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
    await clearChannelToken("amazon", "amazon-spapi-token.yaml");
    await logIntegrationEvent("amazon", true, "desconectado pelo usuário");
    return backToSettings(req, "amazon_disconnected=1");
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro";
    return backToSettings(
      req,
      `amazon_error=${encodeURIComponent(message.slice(0, 80))}`,
    );
  }
}
