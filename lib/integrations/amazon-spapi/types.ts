import { z } from "zod";

/**
 * Minimal Zod schemas for the Amazon SP-API.
 *
 * Initial coverage: Orders + OrderItems. Remaining SP-API fields flow
 * through `.passthrough()`. The schema is refined once the integration goes
 * live (Phase 5+ awaits the `AMAZON_SPAPI_*` envs).
 */

export const amazonOrderItemSchema = z
  .object({
    OrderItemId: z.string(),
    ASIN: z.string(),
    SellerSKU: z.string().optional().default(""),
    Title: z.string(),
    QuantityOrdered: z.number(),
    ItemPrice: z
      .object({ CurrencyCode: z.string(), Amount: z.string() })
      .optional(),
  })
  .passthrough();
export type AmazonOrderItem = z.infer<typeof amazonOrderItemSchema>;

export const amazonOrderSchema = z
  .object({
    AmazonOrderId: z.string(),
    PurchaseDate: z.string(),
    OrderStatus: z.string(),
    OrderTotal: z
      .object({ CurrencyCode: z.string(), Amount: z.string() })
      .optional(),
    NumberOfItemsShipped: z.number().optional(),
    MarketplaceId: z.string().optional(),
  })
  .passthrough();
export type AmazonOrder = z.infer<typeof amazonOrderSchema>;
