import { cacheLife, cacheTag } from "next/cache";
import { requireEnv } from "@/lib/env";
import type { MarketingCampaign } from "@/lib/integrations/marketing/types";
import { getAccessToken } from "./oauth";
import { googleCampaignRowSchema } from "./types";

/**
 * Google Ads REST API client.
 *
 * GAQL (Google Ads Query Language) via `googleAds:search`. Customer ID in
 * `GOOGLE_ADS_CUSTOMER_ID` (accepted with or without hyphens; normalized
 * here). ATTENTION: API versions sunset in ~1 year; v18 died (404 verified
 * on 2026-07-11), v21 is the live version validated by a real smoke test.
 */

const API_VERSION = "v21";
const API_BASE = `https://googleads.googleapis.com/${API_VERSION}`;

const CAMPAIGN_QUERY = `
  SELECT
    campaign.id,
    campaign.name,
    campaign.status,
    metrics.impressions,
    metrics.clicks,
    metrics.cost_micros,
    metrics.conversions,
    metrics.conversions_value,
    metrics.ctr,
    metrics.average_cpc,
    metrics.average_cpm
  FROM campaign
  WHERE segments.date DURING LAST_7_DAYS
  LIMIT 50
`.trim();

export async function listCampaigns(): Promise<MarketingCampaign[]> {
  "use cache";
  cacheTag("google-ads-campaigns");
  cacheLife("hours");
  const token = await getAccessToken();
  // The REST API requires the hyphen-free ID in the path (the .env stores it as in the UI: XXX-XXX-XXXX).
  const customerId = requireEnv("GOOGLE_ADS_CUSTOMER_ID").replace(/-/g, "");
  const developerToken = requireEnv("GOOGLE_ADS_DEVELOPER_TOKEN");

  const res = await fetch(
    `${API_BASE}/customers/${customerId}/googleAds:search`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "developer-token": developerToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: CAMPAIGN_QUERY }),
    },
  );
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // 600 chars: the Google Ads errorCode (e.g. DEVELOPER_TOKEN_INVALID) comes
    // in the details, beyond the generic UNAUTHENTICATED of the first ~300.
    throw new Error(
      `Google Ads ${res.status}: ${body.replace(/\s+/g, " ").slice(0, 600)}`,
    );
  }

  const data = (await res.json()) as { results?: unknown[] };
  const rows = (data.results ?? []).map((r) =>
    googleCampaignRowSchema.parse(r),
  );

  return rows.map(mapRow);
}

/**
 * Live probe (no cache): validates refresh token + developer token with one
 * light call. Errors are expected while the manager (MCC) account does not
 * exist: DEVELOPER_TOKEN_INVALID / DEVELOPER_TOKEN_NOT_APPROVED.
 */
export async function probeAccounts(): Promise<{ count: number }> {
  const token = await getAccessToken();
  const developerToken = requireEnv("GOOGLE_ADS_DEVELOPER_TOKEN");
  const res = await fetch(`${API_BASE}/customers:listAccessibleCustomers`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "developer-token": developerToken,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // 600 chars: the Google Ads errorCode (e.g. DEVELOPER_TOKEN_INVALID) comes
    // in the details, beyond the generic UNAUTHENTICATED of the first ~300.
    throw new Error(
      `Google Ads ${res.status}: ${body.replace(/\s+/g, " ").slice(0, 600)}`,
    );
  }
  const data = (await res.json()) as { resourceNames?: string[] };
  return { count: data.resourceNames?.length ?? 0 };
}

type CampaignRow = ReturnType<typeof googleCampaignRowSchema.parse>;

function mapRow(row: CampaignRow): MarketingCampaign {
  const m = row.metrics;
  const spend = m?.cost_micros ? Number(m.cost_micros) / 1_000_000 : null;
  const conversionsValue = m?.conversions_value
    ? Number(m.conversions_value)
    : null;
  const impressions = m?.impressions ? Number(m.impressions) : null;
  return {
    channel: "google" as const,
    id: row.campaign.id,
    name: row.campaign.name,
    status: row.campaign.status,
    range: "last_7d",
    spend_brl: spend,
    revenue_brl: conversionsValue,
    impressions,
    clicks: m?.clicks ? Number(m.clicks) : null,
    conversions: m?.conversions ? Number(m.conversions) : null,
    cpm: m?.average_cpm ? Number(m.average_cpm) / 1_000_000 : null,
    ctr: m?.ctr ? Number(m.ctr) * 100 : null,
    cpc: m?.average_cpc ? Number(m.average_cpc) / 1_000_000 : null,
    roas: spend && conversionsValue ? conversionsValue / spend : null,
  };
}
