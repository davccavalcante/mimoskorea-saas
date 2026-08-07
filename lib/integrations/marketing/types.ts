import { z } from "zod";

/**
 * Normalized cross-channel campaign type.
 *
 * Each client (`meta`, `google-ads`, `tiktok-ads`, `x-ads`) translates its
 * native payload into this common shape. Enables aggregation without
 * per-channel conditionals in the pages/HIM.
 */

export const marketingChannelSchema = z.enum(["meta", "google", "tiktok", "x"]);
export type MarketingChannel = z.infer<typeof marketingChannelSchema>;

export const marketingCampaignSchema = z.object({
  channel: marketingChannelSchema,
  id: z.string(),
  name: z.string(),
  status: z.string(),
  /** Window covered by the metrics below (e.g. 'last_7d', 'last_30d'). */
  range: z.string().optional(),
  spend_brl: z.number().nullable().optional(),
  revenue_brl: z.number().nullable().optional(),
  impressions: z.number().nullable().optional(),
  clicks: z.number().nullable().optional(),
  conversions: z.number().nullable().optional(),
  cpm: z.number().nullable().optional(),
  ctr: z.number().nullable().optional(),
  cpc: z.number().nullable().optional(),
  roas: z.number().nullable().optional(),
});
export type MarketingCampaign = z.infer<typeof marketingCampaignSchema>;

export interface ChannelResult {
  channel: MarketingChannel;
  ok: boolean;
  campaigns: MarketingCampaign[];
  error?: string;
}
