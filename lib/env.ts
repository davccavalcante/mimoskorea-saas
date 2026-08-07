import { z } from "zod";

/**
 * MKD environment variable validation.
 *
 * Server-only. Import only in code that runs on the server (Route Handlers,
 * Server Components, Server Actions). Throws at build/runtime if something
 * critical is missing.
 *
 * Convention: required keys only for integrations already in production.
 * Other channels stay `.optional()` until their phase lands. The
 * `requireEnv()` helper throws if a phase tries to use a still-optional var.
 */
const serverSchema = z.object({
  GEMINI_API_KEY: z
    .string()
    .min(1, "GEMINI_API_KEY missing — required for HIM and NHE."),
  GEMINI_API_MODEL: z.string().optional(),
  XAI_API_KEY: z.string().optional(),
  XAI_API_MODEL: z.string().optional(),

  // Sentry — no-op without a DSN.
  SENTRY_DSN: z.string().url().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
  SENTRY_AUTH_TOKEN: z.string().optional(),
  SENTRY_ORG: z.string().optional(),
  SENTRY_PROJECT: z.string().optional(),

  // Linx Microvix — Phase 1+. Empty in dev is acceptable (snapshot bootstrap).
  LINX_CNPJ: z.string().optional(),
  LINX_SAIDA_USER: z.string().optional(),
  LINX_SAIDA_PASS: z.string().optional(),
  LINX_SAIDA_KEY: z.string().optional(),
  LINX_B2C_USER: z.string().optional(),
  LINX_B2C_PASS: z.string().optional(),
  LINX_B2C_KEY: z.string().optional(),
  LINX_ENDPOINT: z.string().url().optional(),

  // WooCommerce — Phase 3.
  WOOCOMMERCE_API_URL: z.string().url().optional(),
  WOOCOMMERCE_BASE_URL: z.string().url().optional(),
  WOOCOMMERCE_CONSUMER_KEY: z.string().optional(),
  WOOCOMMERCE_CONSUMER_SECRET: z.string().optional(),

  // Mercado Livre — Phase 4.
  MELI_CLIENT_ID: z.string().optional(),
  MELI_CLIENT_SECRET: z.string().optional(),
  MELI_USER_ID: z.string().optional(),
  MELI_REDIRECT_URL: z.string().url().optional(),
  MELI_REFRESH_TOKEN: z.string().optional(),

  // Amazon Seller Central — Phase 5.
  // - `AMAZON_SPAPI_CLIENT_ID/SECRET`: Login With Amazon (LWA) credentials,
  //   generated in Seller Central → Apps & Services → Develop Apps. Used to
  //   exchange the refresh_token for an access_token via /auth/o2/token.
  // - `AMAZON_APP_ID`: the app's Application ID, read only by the OAuth
  //   connect route. (The old AWS SigV4 vars belonged to a design that was
  //   never implemented and were removed on 2026-08-05.)
  AMAZON_APP_ID: z.string().optional(),
  AMAZON_SPAPI_CLIENT_ID: z.string().optional(),
  AMAZON_SPAPI_CLIENT_SECRET: z.string().optional(),
  AMAZON_SPAPI_REFRESH_TOKEN: z.string().optional(),

  // Shopee — Phase 5.
  // `SHOPEE_SHOP_ID` comes via the OAuth callback or is pinned in the `.env` (known shop).
  // `SHOPEE_REFRESH_TOKEN/ACCESS_TOKEN/EXPIRES_AT` serve as cold-start bootstrap;
  // after the first refresh, the fresh values live in `data/state/shopee-token.yaml`.
  // `SHOPEE_HOST`: prod = `https://partner.shopeemobile.com`; sandbox = `https://partner.test-stable.shopeemobile.com`.
  // `SHOPEE_PUSH_PARTNER_KEY`: separate key used for webhook HMAC.
  SHOPEE_PARTNER_ID: z.string().optional(),
  SHOPEE_PARTNER_KEY: z.string().optional(),
  SHOPEE_SHOP_ID: z.string().optional(),
  SHOPEE_HOST: z.string().url().optional(),
  SHOPEE_STOREFRONT_HOST: z.string().url().optional(),
  SHOPEE_REFRESH_TOKEN: z.string().optional(),
  SHOPEE_ACCESS_TOKEN: z.string().optional(),
  SHOPEE_ACCESS_TOKEN_EXPIRES_AT: z.string().optional(),
  SHOPEE_PUSH_PARTNER_KEY: z.string().optional(),
  SHOPEE_APP_KEY: z.string().optional(),
  SHOPEE_APP_SECRET: z.string().optional(),
  SHOPEE_AFFILIATE_ID: z.string().optional(),
  SHOPEE_REGION: z.string().optional(),
  SHOPEE_REDIRECT_URL: z.string().optional(),
  SHOPEE_TEST_PARTNER_ID: z.string().optional(),
  SHOPEE_TEST_PARTNER_KEY: z.string().optional(),
  SHOPEE_TEST_PUSH_PARTNER_KEY: z.string().optional(),

  // Meta Ads — Phase 6.
  // 6 envs (Facebook for Developers + Business Manager):
  //  - META_APP_ID/SECRET: used in the OAuth flow (POST /oauth/access_token)
  //    and to derive the `<id>|<secret>` app token (limited use).
  //  - META_CLIENT_TOKEN: client SDK token; no `ads_read`. Serves here as a
  //    last-resort public-read fallback.
  //  - META_ACCESS_TOKEN: user/system token with `ads_read` — the primary
  //    Marketing API token. May come via the OAuth callback (persisted in
  //    data/state/meta-token.yaml) or via a system user (manual paste).
  //  - META_BUSINESS_ID: used to enumerate ad accounts when
  //    META_AD_ACCOUNT_ID is not provided (`/{business_id}/owned_ad_accounts`).
  //  - META_AD_ACCOUNT_ID: specific ad account ID (`act_<id>` format in the
  //    API). Overrides the enumeration flow.
  //  - META_REDIRECT_URL: public callback registered at
  //    https://developers.facebook.com/apps → Facebook Login → Settings.
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_CLIENT_TOKEN: z.string().optional(),
  META_ACCESS_TOKEN: z.string().optional(),
  META_BUSINESS_ID: z.string().optional(),
  META_AD_ACCOUNT_ID: z.string().optional(),
  META_REDIRECT_URL: z.string().optional(),

  // Google (OAuth + Ads). The real .env names are `GOOGLE_CLIENT_*`
  // (no `_ADS` prefix). `GOOGLE_ADS_REFRESH_TOKEN` must be generated through
  // the OAuth flow (cloud console) — without it, oauth.ts throws a descriptive error.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_ADS_CUSTOMER_ID: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),
  GOOGLE_ADS_REFRESH_TOKEN: z.string().optional(),

  // TikTok Ads — real prefix `TIKTOK_ADS_*` for usage credentials;
  // `TIKTOK_APP_ID/SECRET` for the OAuth flow.
  TIKTOK_APP_ID: z.string().optional(),
  TIKTOK_APP_SECRET: z.string().optional(),
  TIKTOK_ADS_AD_ACCOUNT_ID: z.string().optional(),
  TIKTOK_ADS_ACCESS_TOKEN: z.string().optional(),

  // X (Twitter) Ads — real prefix `X_ADS_*`.
  X_ADS_API_KEY: z.string().optional(),
  X_ADS_API_SECRET: z.string().optional(),
  X_ADS_ACCESS_TOKEN: z.string().optional(),
  X_ADS_ACCESS_TOKEN_SECRET: z.string().optional(),

  // Cron / VPS.
  CRON_SECRET: z.string().optional(),

  // Auth allowlist override. `*@mimoskorea.com.br` emails are accepted
  // automatically; others must present this hash at signup.
  MKD_INVITE_HASH: z.string().optional(),
  MKD_ALLOWED_DOMAIN: z.string().optional(),

  // Vercel Blob — Phase 1+ (YAML state on Vercel-hosted prod).
  BLOB_READ_WRITE_TOKEN: z.string().optional(),

  // Supabase — Phase 8 (auth only).
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
});

type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_API_MODEL: process.env.GEMINI_API_MODEL,
    XAI_API_KEY: process.env.XAI_API_KEY,
    XAI_API_MODEL: process.env.XAI_API_MODEL,
    SENTRY_DSN: process.env.SENTRY_DSN,
    SENTRY_ENVIRONMENT:
      process.env.SENTRY_ENVIRONMENT ?? process.env.VERCEL_ENV,
    SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
    SENTRY_ORG: process.env.SENTRY_ORG,
    SENTRY_PROJECT: process.env.SENTRY_PROJECT,
    LINX_CNPJ: process.env.LINX_CNPJ,
    LINX_SAIDA_USER: process.env.LINX_SAIDA_USER,
    LINX_SAIDA_PASS: process.env.LINX_SAIDA_PASS,
    LINX_SAIDA_KEY: process.env.LINX_SAIDA_KEY,
    LINX_B2C_USER: process.env.LINX_B2C_USER,
    LINX_B2C_PASS: process.env.LINX_B2C_PASS,
    LINX_B2C_KEY: process.env.LINX_B2C_KEY,
    LINX_ENDPOINT: process.env.LINX_ENDPOINT,
    WOOCOMMERCE_API_URL: process.env.WOOCOMMERCE_API_URL,
    WOOCOMMERCE_BASE_URL: process.env.WOOCOMMERCE_BASE_URL,
    WOOCOMMERCE_CONSUMER_KEY: process.env.WOOCOMMERCE_CONSUMER_KEY,
    WOOCOMMERCE_CONSUMER_SECRET: process.env.WOOCOMMERCE_CONSUMER_SECRET,
    MELI_CLIENT_ID: process.env.MELI_CLIENT_ID,
    MELI_CLIENT_SECRET: process.env.MELI_CLIENT_SECRET,
    MELI_USER_ID: process.env.MELI_USER_ID,
    MELI_REDIRECT_URL: process.env.MELI_REDIRECT_URL,
    MELI_REFRESH_TOKEN: process.env.MELI_REFRESH_TOKEN,
    AMAZON_APP_ID: process.env.AMAZON_APP_ID,
    AMAZON_SPAPI_CLIENT_ID: process.env.AMAZON_SPAPI_CLIENT_ID,
    AMAZON_SPAPI_CLIENT_SECRET: process.env.AMAZON_SPAPI_CLIENT_SECRET,
    AMAZON_SPAPI_REFRESH_TOKEN: process.env.AMAZON_SPAPI_REFRESH_TOKEN,
    SHOPEE_PARTNER_ID: process.env.SHOPEE_PARTNER_ID,
    SHOPEE_PARTNER_KEY: process.env.SHOPEE_PARTNER_KEY,
    SHOPEE_SHOP_ID: process.env.SHOPEE_SHOP_ID,
    SHOPEE_HOST: process.env.SHOPEE_HOST,
    SHOPEE_STOREFRONT_HOST: process.env.SHOPEE_STOREFRONT_HOST,
    SHOPEE_REFRESH_TOKEN: process.env.SHOPEE_REFRESH_TOKEN,
    SHOPEE_ACCESS_TOKEN: process.env.SHOPEE_ACCESS_TOKEN,
    SHOPEE_ACCESS_TOKEN_EXPIRES_AT: process.env.SHOPEE_ACCESS_TOKEN_EXPIRES_AT,
    SHOPEE_PUSH_PARTNER_KEY: process.env.SHOPEE_PUSH_PARTNER_KEY,
    SHOPEE_APP_KEY: process.env.SHOPEE_APP_KEY,
    SHOPEE_APP_SECRET: process.env.SHOPEE_APP_SECRET,
    SHOPEE_AFFILIATE_ID: process.env.SHOPEE_AFFILIATE_ID,
    SHOPEE_REGION: process.env.SHOPEE_REGION,
    SHOPEE_REDIRECT_URL: process.env.SHOPEE_REDIRECT_URL,
    SHOPEE_TEST_PARTNER_ID: process.env.SHOPEE_TEST_PARTNER_ID,
    SHOPEE_TEST_PARTNER_KEY: process.env.SHOPEE_TEST_PARTNER_KEY,
    SHOPEE_TEST_PUSH_PARTNER_KEY: process.env.SHOPEE_TEST_PUSH_PARTNER_KEY,
    META_APP_ID: process.env.META_APP_ID,
    META_APP_SECRET: process.env.META_APP_SECRET,
    META_CLIENT_TOKEN: process.env.META_CLIENT_TOKEN,
    META_ACCESS_TOKEN: process.env.META_ACCESS_TOKEN,
    META_BUSINESS_ID: process.env.META_BUSINESS_ID,
    META_AD_ACCOUNT_ID: process.env.META_AD_ACCOUNT_ID,
    META_REDIRECT_URL: process.env.META_REDIRECT_URL,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_ADS_CUSTOMER_ID: process.env.GOOGLE_ADS_CUSTOMER_ID,
    GOOGLE_ADS_DEVELOPER_TOKEN: process.env.GOOGLE_ADS_DEVELOPER_TOKEN,
    GOOGLE_ADS_REFRESH_TOKEN: process.env.GOOGLE_ADS_REFRESH_TOKEN,
    TIKTOK_APP_ID: process.env.TIKTOK_APP_ID,
    TIKTOK_APP_SECRET: process.env.TIKTOK_APP_SECRET,
    TIKTOK_ADS_AD_ACCOUNT_ID: process.env.TIKTOK_ADS_AD_ACCOUNT_ID,
    TIKTOK_ADS_ACCESS_TOKEN: process.env.TIKTOK_ADS_ACCESS_TOKEN,
    X_ADS_API_KEY: process.env.X_ADS_API_KEY,
    X_ADS_API_SECRET: process.env.X_ADS_API_SECRET,
    X_ADS_ACCESS_TOKEN: process.env.X_ADS_ACCESS_TOKEN,
    X_ADS_ACCESS_TOKEN_SECRET: process.env.X_ADS_ACCESS_TOKEN_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    MKD_INVITE_HASH: process.env.MKD_INVITE_HASH,
    MKD_ALLOWED_DOMAIN: process.env.MKD_ALLOWED_DOMAIN,
    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `- ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/**
 * Requires an optional var to be set. Use inside integrations whose phase
 * is already active (e.g. the Linx client in Phase 2).
 */
export function requireEnv<K extends keyof ServerEnv>(
  key: K,
): NonNullable<ServerEnv[K]> {
  const value = getServerEnv()[key];
  if (value === undefined || value === null || value === "") {
    throw new Error(
      `Environment variable ${String(key)} is required in this phase but is missing.`,
    );
  }
  return value as NonNullable<ServerEnv[K]>;
}
