import { z } from "zod";

/**
 * Zod schemas — Shopee Open Platform v2.
 *
 * Coverage: shop info, item list/base, order list/detail, escrow, push payload.
 * Every schema uses `.passthrough()` to preserve untyped fields (Shopee evolves fast).
 */

// ---------- Shop ----------

export const shopInfoSchema = z
  .object({
    shop_name: z.string().optional().default(""),
    region: z.string().optional().default(""),
    status: z.string().optional().default(""),
    sip_affi_shops: z.array(z.unknown()).optional(),
    is_cb: z.boolean().optional(),
    shop_id: z.number().optional(),
    auth_time: z.number().optional(),
    expire_time: z.number().optional(),
  })
  .passthrough();
export type ShopInfo = z.infer<typeof shopInfoSchema>;

// ---------- Items ----------

export const shopeeItemBriefSchema = z
  .object({
    item_id: z.number(),
    item_status: z.string().optional().default(""),
    update_time: z.number().optional(),
  })
  .passthrough();
export type ShopeeItemBrief = z.infer<typeof shopeeItemBriefSchema>;

export const shopeeItemBaseSchema = z
  .object({
    item_id: z.number(),
    item_name: z.string().optional().default(""),
    item_sku: z.string().optional().default(""),
    item_status: z.string().optional().default(""),
    has_model: z.boolean().optional(),
    category_id: z.number().optional(),
    description: z.string().optional().default(""),
    image: z
      .object({
        image_url_list: z.array(z.string()).optional().default([]),
      })
      .passthrough()
      .optional(),
    price_info: z
      .array(
        z
          .object({
            currency: z.string().optional().default("BRL"),
            current_price: z.number().optional(),
            original_price: z.number().optional(),
          })
          .passthrough(),
      )
      .optional()
      .default([]),
    stock_info_v2: z
      .object({
        summary_info: z
          .object({
            total_available_stock: z.number().optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();
export type ShopeeItemBase = z.infer<typeof shopeeItemBaseSchema>;

// ---------- Orders ----------

export const shopeeOrderItemSchema = z
  .object({
    item_id: z.number(),
    item_name: z.string().optional().default(""),
    item_sku: z.string().optional().default(""),
    model_id: z.number().optional(),
    model_sku: z.string().optional().default(""),
    model_quantity_purchased: z.number().optional().default(0),
    model_discounted_price: z.number().optional().default(0),
    model_original_price: z.number().optional().default(0),
    image_info: z
      .object({
        image_url: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();
export type ShopeeOrderItem = z.infer<typeof shopeeOrderItemSchema>;

export const shopeeOrderSchema = z
  .object({
    order_sn: z.string(),
    order_status: z.string(),
    create_time: z.number(),
    update_time: z.number().optional(),
    total_amount: z.number().optional().default(0),
    currency: z.string().optional().default("BRL"),
    buyer_username: z.string().optional().default(""),
    item_list: z.array(shopeeOrderItemSchema).optional().default([]),
    shipping_carrier: z.string().optional().default(""),
    tracking_no: z.string().optional().default(""),
  })
  .passthrough();
export type ShopeeOrder = z.infer<typeof shopeeOrderSchema>;

// alias kept for compat with the old client.ts.
export const shopeeItemSchema = shopeeItemBaseSchema;
export type ShopeeItem = ShopeeItemBase;

// ---------- Escrow / payment ----------

export const shopeeEscrowSchema = z
  .object({
    order_sn: z.string(),
    buyer_total_amount: z.number().optional(),
    seller_total_amount: z.number().optional(),
    commission_fee: z.number().optional(),
    service_fee: z.number().optional(),
    transaction_fee: z.number().optional(),
    escrow_amount: z.number().optional(),
  })
  .passthrough();
export type ShopeeEscrow = z.infer<typeof shopeeEscrowSchema>;

// ---------- Push payload ----------

export const shopeePushPayloadSchema = z
  .object({
    code: z.number(), // event kind (1=auth, 2=order_status, 3=tracking, etc)
    shop_id: z.number().optional(),
    timestamp: z.number(),
    data: z.unknown(),
  })
  .passthrough();
export type ShopeePushPayload = z.infer<typeof shopeePushPayloadSchema>;
