import { cacheLife, cacheTag } from "next/cache";
import type { MarketingCampaign } from "@/lib/integrations/marketing/types";
import { resolveAccessToken } from "./oauth";
import { metaAdSchema, metaCampaignSchema, metaInsightSchema } from "./types";

/**
 * Meta Marketing API v21 client.
 *
 * Token: see `oauth.ts > resolveAccessToken()` (chain OAuth yaml -> system
 * user env -> app token -> client token).
 *
 * Ad accounts:
 *  - If `META_AD_ACCOUNT_ID` is set, uses only that one.
 *  - Otherwise, enumerates via `/{META_BUSINESS_ID}/owned_ad_accounts`.
 *  - With neither, throws a descriptive error.
 */

const API_VERSION = "v21.0";
const API_BASE = `https://graph.facebook.com/${API_VERSION}`;

async function metaFetch<T>(
  path: string,
  params: URLSearchParams,
  token: string,
): Promise<T> {
  // The token travels in the Authorization header, never in the query
  // string (query URLs can leak into proxy/access logs).
  const res = await fetch(`${API_BASE}${path}?${params.toString()}`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Meta ${res.status} on ${path}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

async function resolveAdAccountIds(token: string): Promise<string[]> {
  const explicit = process.env.META_AD_ACCOUNT_ID;
  if (explicit)
    return [explicit.startsWith("act_") ? explicit.slice(4) : explicit];

  const businessId = process.env.META_BUSINESS_ID;
  if (!businessId) {
    throw new Error(
      "Configure META_AD_ACCOUNT_ID OU META_BUSINESS_ID em .env. Sem nenhum dos dois, não é possível listar campanhas.",
    );
  }
  const params = new URLSearchParams();
  params.set("fields", "id,account_id,name");
  params.set("limit", "25");
  const data = await metaFetch<{
    data?: { id: string; account_id?: string }[];
  }>(`/${businessId}/owned_ad_accounts`, params, token);
  const ids = (data.data ?? []).map(
    (a) => a.account_id ?? a.id.replace(/^act_/, ""),
  );
  if (ids.length === 0) {
    throw new Error(
      `Business ${businessId} não tem ad accounts visíveis para este token. Verifique escopo business_management/ads_read.`,
    );
  }
  return ids;
}

export async function listCampaigns(): Promise<MarketingCampaign[]> {
  "use cache";
  cacheTag("meta-campaigns");
  cacheLife("hours");

  const { token } = await resolveAccessToken();
  const accountIds = await resolveAdAccountIds(token);

  const allCampaigns: MarketingCampaign[] = [];
  for (const accountId of accountIds) {
    const params = new URLSearchParams();
    params.set(
      "fields",
      "id,name,status,objective,daily_budget,lifetime_budget",
    );
    params.set("limit", "50");

    const data = await metaFetch<{ data: unknown[] }>(
      `/act_${accountId}/campaigns`,
      params,
      token,
    );
    const campaigns = (data.data ?? []).map((r) => metaCampaignSchema.parse(r));

    const insightsPromises = campaigns.map((c) =>
      fetchInsight(c.id, token).catch(() => null),
    );
    const insights = await Promise.all(insightsPromises);

    for (let i = 0; i < campaigns.length; i++) {
      const c = campaigns[i]!;
      const ins = insights[i];
      allCampaigns.push({
        channel: "meta" as const,
        id: c.id,
        name: c.name,
        status: c.status,
        range: "last_7d",
        spend_brl: ins?.spend ? Number(ins.spend) : null,
        impressions: ins?.impressions ? Number(ins.impressions) : null,
        clicks: ins?.clicks ? Number(ins.clicks) : null,
        cpm: ins?.cpm ? Number(ins.cpm) : null,
        ctr: ins?.ctr ? Number(ins.ctr) : null,
        cpc: ins?.cpc ? Number(ins.cpc) : null,
        conversions: ins?.actions
          ? Number(
              ins.actions.find((a) => a.action_type === "purchase")?.value ?? 0,
            )
          : null,
        revenue_brl: null,
        roas: null,
      });
    }
  }
  return allCampaigns;
}

/**
 * Cache-FREE probe: validates token + account with 1 light call
 * (`/campaigns?limit=1`). Throws with the real Graph API message on failure
 * (used by the Settings card to persist the channel's honest status).
 */
export async function probeAccount(): Promise<{
  accountId: string;
  tokenSource: string;
}> {
  const { token, source } = await resolveAccessToken();
  const accountIds = await resolveAdAccountIds(token);
  const accountId = accountIds[0]!;
  const params = new URLSearchParams();
  params.set("fields", "id");
  params.set("limit", "1");
  await metaFetch<{ data?: unknown[] }>(
    `/act_${accountId}/campaigns`,
    params,
    token,
  );
  return { accountId, tokenSource: source };
}

/** Normalized creative row for the A/B page (`/marketing/creatives`). */
export interface AdCreativeRow {
  id: string;
  name: string;
  status: string;
  campaignName: string;
  thumbnailUrl: string | null;
  title: string | null;
  body: string | null;
  impressions: number;
  clicks: number;
  spendBrl: number;
}

/**
 * Lists account-level ads with creative + insights (last 30d) in a single
 * call per account (`/act_X/ads` with nested fields) — the 30d window gives
 * the A/B test a larger sample than the campaigns' 7d.
 */
export async function listAds(): Promise<AdCreativeRow[]> {
  "use cache";
  cacheTag("meta-ads");
  cacheLife("hours");

  const { token } = await resolveAccessToken();
  const accountIds = await resolveAdAccountIds(token);

  const rows: AdCreativeRow[] = [];
  for (const accountId of accountIds) {
    const params = new URLSearchParams();
    params.set(
      "fields",
      "id,name,status,campaign{name},creative{thumbnail_url,image_url,title,body},insights.date_preset(last_30d){impressions,clicks,ctr,spend}",
    );
    params.set("limit", "100");
    const data = await metaFetch<{ data: unknown[] }>(
      `/act_${accountId}/ads`,
      params,
      token,
    );
    for (const raw of data.data ?? []) {
      const ad = metaAdSchema.parse(raw);
      const ins = ad.insights?.data?.[0];
      rows.push({
        id: ad.id,
        name: ad.name,
        status: ad.status,
        campaignName: ad.campaign?.name ?? "Sem campanha",
        thumbnailUrl:
          ad.creative?.image_url ?? ad.creative?.thumbnail_url ?? null,
        title: ad.creative?.title ?? null,
        body: ad.creative?.body ?? null,
        impressions: Number(ins?.impressions ?? 0),
        clicks: Number(ins?.clicks ?? 0),
        spendBrl: Number(ins?.spend ?? 0),
      });
    }
  }
  return rows;
}

async function fetchInsight(campaignId: string, token: string) {
  const params = new URLSearchParams();
  params.set("fields", "spend,impressions,clicks,cpm,ctr,cpc,actions");
  params.set("date_preset", "last_7d");
  const data = await metaFetch<{ data: unknown[] }>(
    `/${campaignId}/insights`,
    params,
    token,
  );
  const first = data.data?.[0];
  return first ? metaInsightSchema.parse(first) : null;
}

export interface CampaignDetail {
  id: string;
  name: string;
  status: string;
  objective?: string | undefined;
  insightsLast7d: ReturnType<typeof emptyInsights>;
  insightsDaily: {
    date: string;
    spend: number;
    impressions: number;
    clicks: number;
    conversions: number;
  }[];
  ads: {
    id: string;
    name: string;
    status: string;
    creative: {
      thumbnail_url?: string;
      image_url?: string;
      title?: string;
      body?: string;
    } | null;
  }[];
}

function emptyInsights() {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    ctr: 0,
    cpm: 0,
    conversions: 0,
  };
}

export async function getCampaign(id: string): Promise<CampaignDetail> {
  "use cache";
  cacheTag(`meta-campaign-${id}`);
  cacheLife("hours");
  const { token } = await resolveAccessToken();

  // Campaign base
  const baseParams = new URLSearchParams();
  baseParams.set(
    "fields",
    "id,name,status,objective,daily_budget,lifetime_budget",
  );
  const base = await metaFetch<{
    id: string;
    name: string;
    status: string;
    objective?: string;
  }>(`/${id}`, baseParams, token);

  // Aggregated + daily insights
  const insP = new URLSearchParams();
  insP.set("fields", "spend,impressions,clicks,cpm,ctr,actions");
  insP.set("date_preset", "last_7d");
  const insRoot = await metaFetch<{ data: unknown[] }>(
    `/${id}/insights`,
    insP,
    token,
  ).catch(() => ({ data: [] }));
  const agg = insRoot.data?.[0]
    ? metaInsightSchema.parse(insRoot.data[0])
    : null;

  const dailyP = new URLSearchParams();
  dailyP.set("fields", "spend,impressions,clicks,actions");
  dailyP.set("date_preset", "last_7d");
  dailyP.set("time_increment", "1");
  const insDaily = await metaFetch<{
    data: {
      date_start: string;
      spend?: string;
      impressions?: string;
      clicks?: string;
      actions?: { action_type: string; value: string }[];
    }[];
  }>(`/${id}/insights`, dailyP, token).catch(() => ({ data: [] }));

  // Ads (creatives) — fetches up to 25.
  const adsP = new URLSearchParams();
  adsP.set(
    "fields",
    "id,name,status,creative{thumbnail_url,image_url,title,body}",
  );
  adsP.set("limit", "25");
  const adsResp = await metaFetch<{
    data: {
      id: string;
      name: string;
      status: string;
      creative?: {
        thumbnail_url?: string;
        image_url?: string;
        title?: string;
        body?: string;
      };
    }[];
  }>(`/${id}/ads`, adsP, token).catch(() => ({ data: [] }));

  return {
    id: base.id,
    name: base.name,
    status: base.status,
    objective: base.objective,
    insightsLast7d: agg
      ? {
          spend: Number(agg.spend ?? 0),
          impressions: Number(agg.impressions ?? 0),
          clicks: Number(agg.clicks ?? 0),
          ctr: Number(agg.ctr ?? 0),
          cpm: Number(agg.cpm ?? 0),
          conversions: Number(
            agg.actions?.find((a) => a.action_type === "purchase")?.value ?? 0,
          ),
        }
      : emptyInsights(),
    insightsDaily: (insDaily.data ?? []).map((d) => ({
      date: d.date_start,
      spend: Number(d.spend ?? 0),
      impressions: Number(d.impressions ?? 0),
      clicks: Number(d.clicks ?? 0),
      conversions: Number(
        d.actions?.find((a) => a.action_type === "purchase")?.value ?? 0,
      ),
    })),
    ads: (adsResp.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      status: a.status,
      creative: a.creative ?? null,
    })),
  };
}
