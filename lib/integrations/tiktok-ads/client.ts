import { cacheLife, cacheTag } from "next/cache";
import { requireEnv } from "@/lib/env";
import { readChannelToken } from "@/lib/integrations/_oauth/helpers";
import type { MarketingCampaign } from "@/lib/integrations/marketing/types";
import { tiktokCampaignSchema, tiktokReportSchema } from "./types";

/**
 * TikTok Marketing API v1.3 client.
 *
 * Auth: long-lived `TIKTOK_ADS_ACCESS_TOKEN`. `Access-Token` header.
 * Note: TikTok returns metrics in USD; BRL conversion is outside the MVP
 * (HIM can annotate the currency via `range`).
 */

const API_BASE = "https://business-api.tiktok.com/open_api/v1.3";

async function resolveToken(): Promise<string> {
  const persisted = await readChannelToken("tiktok-ads-token.yaml");
  if (persisted?.access_token) return persisted.access_token;
  return requireEnv("TIKTOK_ADS_ACCESS_TOKEN");
}

async function tiktokFetch<T>(
  path: string,
  params: URLSearchParams,
): Promise<T> {
  const token = await resolveToken();
  const res = await fetch(`${API_BASE}${path}?${params.toString()}`, {
    headers: { "Access-Token": token, Accept: "application/json" },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`TikTok ${res.status} on ${path}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

export async function listCampaigns(): Promise<MarketingCampaign[]> {
  "use cache";
  cacheTag("tiktok-campaigns");
  cacheLife("hours");
  const persisted = await readChannelToken("tiktok-ads-token.yaml");
  const fromYaml = persisted?.extra?.advertiser_ids?.split(",")[0];
  const advertiserId = fromYaml || requireEnv("TIKTOK_ADS_AD_ACCOUNT_ID");

  const cParams = new URLSearchParams();
  cParams.set("advertiser_id", advertiserId);
  cParams.set("page_size", "50");
  const cData = await tiktokFetch<{ data?: { list?: unknown[] } }>(
    "/campaign/get/",
    cParams,
  );
  const campaigns = (cData.data?.list ?? []).map((r) =>
    tiktokCampaignSchema.parse(r),
  );

  const rParams = new URLSearchParams();
  rParams.set("advertiser_id", advertiserId);
  rParams.set("report_type", "BASIC");
  rParams.set("data_level", "AUCTION_CAMPAIGN");
  rParams.set("dimensions", '["campaign_id"]');
  rParams.set(
    "metrics",
    '["spend","impressions","clicks","ctr","cpc","cpm","conversion","conversion_value"]',
  );
  rParams.set("start_date", dateNDaysAgo(7));
  rParams.set("end_date", dateNDaysAgo(0));
  const rData = await tiktokFetch<{ data?: { list?: unknown[] } }>(
    "/report/integrated/get/",
    rParams,
  );
  const reports = (rData.data?.list ?? []).map((r) =>
    tiktokReportSchema.parse(r),
  );
  const reportsByCampaign = new Map(
    reports.map((r) => [r.dimensions?.campaign_id ?? "", r]),
  );

  return campaigns.map((c) => {
    const r = reportsByCampaign.get(c.campaign_id);
    const spend = r?.metrics?.spend ? Number(r.metrics.spend) : null;
    const conversionValue = r?.metrics?.conversion_value
      ? Number(r.metrics.conversion_value)
      : null;
    return {
      channel: "tiktok" as const,
      id: c.campaign_id,
      name: c.campaign_name,
      status: c.operation_status,
      range: "last_7d",
      spend_brl: spend,
      revenue_brl: conversionValue,
      impressions: r?.metrics?.impressions
        ? Number(r.metrics.impressions)
        : null,
      clicks: r?.metrics?.clicks ? Number(r.metrics.clicks) : null,
      conversions: r?.metrics?.conversion ? Number(r.metrics.conversion) : null,
      cpm: r?.metrics?.cpm ? Number(r.metrics.cpm) : null,
      ctr: r?.metrics?.ctr ? Number(r.metrics.ctr) : null,
      cpc: r?.metrics?.cpc ? Number(r.metrics.cpc) : null,
      roas: spend && conversionValue ? conversionValue / spend : null,
    };
  });
}

function dateNDaysAgo(n: number): string {
  const d = new Date(Date.now() - n * 86_400_000);
  return d.toISOString().slice(0, 10);
}
