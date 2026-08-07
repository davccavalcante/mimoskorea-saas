import { listCampaigns as googleList } from "@/lib/integrations/google-ads/client";
import { listCampaigns as metaList } from "@/lib/integrations/meta/client";
import { listCampaigns as tiktokList } from "@/lib/integrations/tiktok-ads/client";
import { listCampaigns as xList } from "@/lib/integrations/x-ads/client";
import type {
  ChannelResult,
  MarketingCampaign,
  MarketingChannel,
} from "./types";

/**
 * Cross-channel fan-out. Does not fail when a channel is unavailable —
 * each failure becomes `{ ok: false, error }` in the result.
 */
export async function listAllCampaigns(): Promise<ChannelResult[]> {
  const settled = await Promise.allSettled([
    metaList(),
    googleList(),
    tiktokList(),
    xList(),
  ]);
  const channels: MarketingChannel[] = ["meta", "google", "tiktok", "x"];
  return settled.map((res, i) => {
    const channel = channels[i]!;
    if (res.status === "fulfilled") {
      return { channel, ok: true, campaigns: res.value };
    }
    return {
      channel,
      ok: false,
      campaigns: [],
      error:
        res.reason instanceof Error ? res.reason.message : String(res.reason),
    };
  });
}

export interface ChannelTotals {
  channel: MarketingChannel;
  campaigns: number;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number | null;
  cpm: number | null;
  roas: number | null;
}

export function totalsByChannel(results: ChannelResult[]): ChannelTotals[] {
  return results.map((r) => {
    const t = aggregate(r.campaigns);
    return { channel: r.channel, campaigns: r.campaigns.length, ...t };
  });
}

export function totalsAcross(
  results: ChannelResult[],
): Omit<ChannelTotals, "channel" | "campaigns"> & { campaigns: number } {
  const all = results.flatMap((r) => r.campaigns);
  const t = aggregate(all);
  return { campaigns: all.length, ...t };
}

function aggregate(campaigns: MarketingCampaign[]): {
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number | null;
  cpm: number | null;
  roas: number | null;
} {
  let spend = 0;
  let revenue = 0;
  let impressions = 0;
  let clicks = 0;
  let conversions = 0;
  for (const c of campaigns) {
    spend += c.spend_brl ?? 0;
    revenue += c.revenue_brl ?? 0;
    impressions += c.impressions ?? 0;
    clicks += c.clicks ?? 0;
    conversions += c.conversions ?? 0;
  }
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : null;
  const cpm = impressions > 0 ? (spend / impressions) * 1000 : null;
  const roas = spend > 0 ? revenue / spend : null;
  return { spend, revenue, impressions, clicks, conversions, ctr, cpm, roas };
}
