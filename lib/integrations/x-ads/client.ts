import { cacheLife, cacheTag } from "next/cache";
import type { MarketingCampaign } from "@/lib/integrations/marketing/types";
import { buildAuthorizationHeader } from "./oauth";
import { xCampaignSchema } from "./types";

/**
 * X Ads API v12 client.
 *
 * Status: skeleton — lists campaigns without metrics. Metrics live in a
 * separate `/stats/accounts/{id}` endpoint, to be added once the envs validate.
 *
 * Account ID: `X_ACCESS_TOKEN` is bound to a single account; this skeleton
 * calls the `/accounts` listing first when needed.
 */

const API_BASE = "https://ads-api.x.com/12";

async function xFetch<T>(path: string): Promise<T> {
  const url = `${API_BASE}${path}`;
  const auth = buildAuthorizationHeader("GET", url);
  const res = await fetch(url, {
    headers: { Authorization: auth, Accept: "application/json" },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`X Ads ${res.status} on ${path}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

/**
 * Live probe (no cache): one light `/accounts` call validates the OAuth
 * 1.0a signature + the app's Ads API access. An error is expected until X
 * approves the app: 403 UNAUTHORIZED_CLIENT_APPLICATION.
 */
export async function probeAccounts(): Promise<{
  count: number;
  firstAccountId: string | null;
}> {
  const resp = await xFetch<{ data?: { id: string }[] }>("/accounts");
  return {
    count: resp.data?.length ?? 0,
    firstAccountId: resp.data?.[0]?.id ?? null,
  };
}

export async function listCampaigns(): Promise<MarketingCampaign[]> {
  "use cache";
  cacheTag("x-ads-campaigns");
  cacheLife("hours");
  // Primeiro descobre o account_id do token autenticado.
  const accountsResp = await xFetch<{ data?: { id: string }[] }>("/accounts");
  const accountId = accountsResp.data?.[0]?.id;
  if (!accountId) return [];

  const data = await xFetch<{ data?: unknown[] }>(
    `/accounts/${accountId}/campaigns`,
  );
  const campaigns = (data.data ?? []).map((r) => xCampaignSchema.parse(r));

  return campaigns.map((c) => ({
    channel: "x" as const,
    id: c.id,
    name: c.name,
    status: c.entity_status ?? "unknown",
    range: "last_7d",
    spend_brl: null,
    revenue_brl: null,
    impressions: null,
    clicks: null,
    conversions: null,
    cpm: null,
    ctr: null,
    cpc: null,
    roas: null,
  }));
}
