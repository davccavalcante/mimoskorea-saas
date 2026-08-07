import { z } from "zod";

/**
 * Minimal Zod schemas for the Meta Marketing API v21+.
 * Status: LIVE — consumed by the connected Meta Ads channel.
 */

export const metaCampaignSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    status: z.string(),
    objective: z.string().optional(),
    daily_budget: z.string().nullable().optional(),
    lifetime_budget: z.string().nullable().optional(),
  })
  .passthrough();
export type MetaCampaign = z.infer<typeof metaCampaignSchema>;

/** Ad account-level with nested creative + insights (`/act_X/ads`). */
export const metaAdSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    status: z.string(),
    campaign: z
      .object({ id: z.string().optional(), name: z.string().optional() })
      .passthrough()
      .optional(),
    creative: z
      .object({
        id: z.string().optional(),
        thumbnail_url: z.string().optional(),
        image_url: z.string().optional(),
        title: z.string().optional(),
        body: z.string().optional(),
      })
      .passthrough()
      .optional(),
    insights: z
      .object({
        data: z
          .array(
            z
              .object({
                impressions: z.string().optional(),
                clicks: z.string().optional(),
                ctr: z.string().optional(),
                spend: z.string().optional(),
              })
              .passthrough(),
          )
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();
export type MetaAd = z.infer<typeof metaAdSchema>;

export const metaInsightSchema = z
  .object({
    campaign_id: z.string().optional(),
    spend: z.string().optional(),
    impressions: z.string().optional(),
    clicks: z.string().optional(),
    cpm: z.string().optional(),
    ctr: z.string().optional(),
    cpc: z.string().optional(),
    actions: z
      .array(
        z.object({ action_type: z.string(), value: z.string() }).passthrough(),
      )
      .optional(),
  })
  .passthrough();
export type MetaInsight = z.infer<typeof metaInsightSchema>;
