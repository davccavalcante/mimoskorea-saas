import { z } from "zod";

/**
 * Minimal Zod schemas for the Google Ads REST API (v21 GAQL).
 * Status: LIVE — consumed by the connected Google Ads channel.
 */

export const googleCampaignRowSchema = z
  .object({
    campaign: z
      .object({
        id: z.string(),
        name: z.string(),
        status: z.string(),
      })
      .passthrough(),
    metrics: z
      .object({
        impressions: z.string().optional(),
        clicks: z.string().optional(),
        cost_micros: z.string().optional(),
        conversions: z.number().or(z.string()).optional(),
        conversions_value: z.number().or(z.string()).optional(),
        ctr: z.number().or(z.string()).optional(),
        average_cpc: z.string().optional(),
        average_cpm: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();
export type GoogleCampaignRow = z.infer<typeof googleCampaignRowSchema>;
