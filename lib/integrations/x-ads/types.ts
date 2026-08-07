import { z } from "zod";

/**
 * Minimal Zod schemas for the X Ads API v12.
 * Status: credentials applied; awaiting X's Ads API app approval.
 *
 * Attention: X Ads uses OAuth 1.0a (HMAC-SHA1 signing). `oauth.ts` has the
 * minimal helper. This phase's client is deliberately conservative —
 * listCampaigns without metrics until a live integration validates the
 * response structure.
 */

export const xCampaignSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    entity_status: z.string().optional(),
    funding_instrument_id: z.string().optional(),
    daily_budget_amount_local_micro: z.number().nullable().optional(),
    total_budget_amount_local_micro: z.number().nullable().optional(),
  })
  .passthrough();
export type XCampaign = z.infer<typeof xCampaignSchema>;
