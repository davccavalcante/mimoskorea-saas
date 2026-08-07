import { z } from "zod";

/**
 * Minimal Zod schemas for the TikTok Marketing API v1.3.
 * Status: config-dependent — the client is real; metrics flow once the
 * `TIKTOK_*` envs are configured.
 */

export const tiktokCampaignSchema = z
  .object({
    campaign_id: z.string(),
    campaign_name: z.string(),
    operation_status: z.string(),
    secondary_status: z.string().optional(),
    objective_type: z.string().optional(),
    budget: z.number().optional(),
  })
  .passthrough();
export type TiktokCampaign = z.infer<typeof tiktokCampaignSchema>;

export const tiktokReportSchema = z
  .object({
    dimensions: z.object({ campaign_id: z.string() }).passthrough().optional(),
    metrics: z
      .object({
        spend: z.string().optional(),
        impressions: z.string().optional(),
        clicks: z.string().optional(),
        ctr: z.string().optional(),
        cpc: z.string().optional(),
        cpm: z.string().optional(),
        conversion: z.string().optional(),
        conversion_value: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();
export type TiktokReport = z.infer<typeof tiktokReportSchema>;
