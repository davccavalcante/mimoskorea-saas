/**
 * Commission/fee table per sales channel.
 *
 * Sources (collected on 2026-04-30):
 *  - Mercado Livre Classic Brazil: 12% standard + R$ 6 fixed below R$ 79.
 *    https://www.mercadolivre.com.br/ajuda/4148
 *  - Amazon BR Seller program: 12% standard category; additional FBA fees.
 *  - Shopee Mall: 14% Brazil 2025.
 *  - WooCommerce: 0% platform + gateway (Mercado Pago default ~3.99% + R$0.49).
 *
 * Re-evaluate quarterly — channels adjust their tables often.
 */

export interface ChannelCommission {
  channel: string;
  label: string;
  rate_pct: number;
  fixed_brl: number;
  notes: string;
}

export const COMMISSION_TABLE: ChannelCommission[] = [
  {
    channel: "mercadolivre",
    label: "Mercado Livre",
    rate_pct: 12,
    fixed_brl: 6,
    notes: "Clássico. Fixed só vale se venda < R$ 79.",
  },
  {
    channel: "amazon",
    label: "Amazon BR",
    rate_pct: 12,
    fixed_brl: 0,
    notes: "Categoria padrão. FBA cobra adicional por unidade armazenada.",
  },
  {
    channel: "shopee",
    label: "Shopee",
    rate_pct: 14,
    fixed_brl: 0,
    notes: "Shopee Mall 2025 BR.",
  },
  {
    channel: "woocommerce",
    label: "WooCommerce + Mercado Pago",
    rate_pct: 3.99,
    fixed_brl: 0.49,
    notes: "Plataforma 0%; gateway MP cobra a taxa.",
  },
];

export function estimateChannelFee(channel: string, gross_brl: number): number {
  const c = COMMISSION_TABLE.find((row) => row.channel === channel);
  if (!c) return 0;
  const variable = (gross_brl * c.rate_pct) / 100;
  const fixed =
    c.channel === "mercadolivre" && gross_brl >= 79 ? 0 : c.fixed_brl;
  return variable + fixed;
}
