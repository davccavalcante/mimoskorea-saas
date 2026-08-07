import { z } from "zod";

/**
 * Zod schemas for WooCommerce REST v3.
 *
 * Minimal MVP coverage: orders + products + line items. Extra WooCommerce
 * fields flow through `.passthrough()` so they do not fail in production.
 */

export const wooOrderStatusSchema = z.enum([
  "pending",
  "processing",
  "on-hold",
  "completed",
  "cancelled",
  "refunded",
  "failed",
  "trash",
  "checkout-draft",
]);
export type WooOrderStatus = z.infer<typeof wooOrderStatusSchema>;

export const wooLineItemSchema = z
  .object({
    id: z.number(),
    name: z.string(),
    product_id: z.number(),
    variation_id: z.number().optional(),
    sku: z.string().optional().default(""),
    quantity: z.number(),
    subtotal: z.string().optional().default(""),
    total: z.string(),
    total_tax: z.string().optional().default(""),
    // Woo REST v3 quirk: in line_items the `image.id` arrives as a STRING
    // (e.g. "219"), unlike products where it is a number. Real probe 2026-07-10
    // confirmed it (6x across 2 orders). `coerce` accepts both.
    image: z
      .object({ id: z.coerce.number().optional(), src: z.string() })
      .optional(),
  })
  .passthrough();
export type WooLineItem = z.infer<typeof wooLineItemSchema>;

export const wooOrderSchema = z
  .object({
    id: z.number(),
    number: z.string(),
    status: wooOrderStatusSchema.or(z.string()),
    currency: z.string(),
    date_created: z.string(),
    date_modified: z.string(),
    total: z.string(),
    customer_id: z.number(),
    billing: z
      .object({
        first_name: z.string().optional().default(""),
        last_name: z.string().optional().default(""),
        email: z.string().optional().default(""),
        phone: z.string().optional().default(""),
        address_1: z.string().optional().default(""),
        address_2: z.string().optional().default(""),
        city: z.string().optional().default(""),
        state: z.string().optional().default(""),
        postcode: z.string().optional().default(""),
        country: z.string().optional().default(""),
      })
      .passthrough()
      .optional(),
    shipping: z
      .object({
        first_name: z.string().optional().default(""),
        last_name: z.string().optional().default(""),
        address_1: z.string().optional().default(""),
        address_2: z.string().optional().default(""),
        city: z.string().optional().default(""),
        state: z.string().optional().default(""),
        postcode: z.string().optional().default(""),
        country: z.string().optional().default(""),
      })
      .passthrough()
      .optional(),
    payment_method: z.string().optional().default(""),
    payment_method_title: z.string().optional().default(""),
    shipping_total: z.string().optional().default(""),
    discount_total: z.string().optional().default(""),
    customer_note: z.string().optional().default(""),
    line_items: z.array(wooLineItemSchema).default([]),
  })
  .passthrough();
export type WooOrder = z.infer<typeof wooOrderSchema>;

export const wooProductSchema = z
  .object({
    id: z.number(),
    name: z.string(),
    slug: z.string().optional(),
    permalink: z.string().optional(),
    sku: z.string().optional().default(""),
    status: z.string(),
    stock_quantity: z.number().nullable().optional(),
    stock_status: z.string().optional().default("instock"),
    price: z.string().optional().default(""),
    regular_price: z.string().optional().default(""),
    sale_price: z.string().optional().default(""),
    short_description: z.string().optional().default(""),
    images: z
      .array(
        z
          .object({
            id: z.number().optional(),
            src: z.string(),
            name: z.string().optional(),
            alt: z.string().optional(),
          })
          .passthrough(),
      )
      .optional()
      .default([]),
    categories: z
      .array(
        z
          .object({
            id: z.number(),
            name: z.string(),
            slug: z.string().optional(),
          })
          .passthrough(),
      )
      .optional()
      .default([]),
  })
  .passthrough();
export type WooProduct = z.infer<typeof wooProductSchema>;
