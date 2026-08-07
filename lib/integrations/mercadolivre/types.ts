import { z } from "zod";

/**
 * Zod schemas for the Mercado Livre Marketplace API.
 *
 * Minimal coverage: orders + items + reputation. Remaining fields flow
 * through `.passthrough()`.
 */

export const mlOrderItemSchema = z
  .object({
    item: z
      .object({
        id: z.string(),
        title: z.string(),
        seller_sku: z.string().nullable().optional(),
      })
      .passthrough(),
    quantity: z.number(),
    unit_price: z.number(),
  })
  .passthrough();
export type MlOrderItem = z.infer<typeof mlOrderItemSchema>;

export const mlOrderSchema = z
  .object({
    id: z.number(),
    status: z.string(),
    date_created: z.string(),
    total_amount: z.number(),
    currency_id: z.string(),
    buyer: z
      .object({
        id: z.number(),
        nickname: z.string().optional().default(""),
      })
      .passthrough()
      .optional(),
    order_items: z.array(mlOrderItemSchema).default([]),
  })
  .passthrough();
export type MlOrder = z.infer<typeof mlOrderSchema>;

/**
 * Detailed ML item (`/items/{id}`). Contains pictures + price + status.
 */
export const mlItemSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    permalink: z.string().optional(),
    price: z.number(),
    currency_id: z.string().optional().default("BRL"),
    available_quantity: z.number().optional(),
    sold_quantity: z.number().optional(),
    status: z.string().optional(),
    seller_sku: z.string().nullable().optional(),
    pictures: z
      .array(
        z
          .object({
            id: z.string().optional(),
            url: z.string(),
            secure_url: z.string().optional(),
          })
          .passthrough(),
      )
      .optional()
      .default([]),
    thumbnail: z.string().optional(),
    listing_type_id: z.string().optional(),
    category_id: z.string().optional(),
  })
  .passthrough();
export type MlItem = z.infer<typeof mlItemSchema>;

export const mlReputationSchema = z
  .object({
    level_id: z.string().nullable().optional(),
    power_seller_status: z.string().nullable().optional(),
    transactions: z
      .object({
        completed: z.number(),
        canceled: z.number(),
        ratings: z
          .object({
            positive: z.number(),
            neutral: z.number(),
            negative: z.number(),
          })
          .partial()
          .optional(),
      })
      .partial()
      .optional(),
  })
  .passthrough();
export type MlReputation = z.infer<typeof mlReputationSchema>;
