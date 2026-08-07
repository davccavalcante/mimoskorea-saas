"use server";

import { revalidateTag } from "next/cache";
import { pingGemini } from "@/lib/ai/llm/gemini-pool";
import { probeParticipations as amazonProbeParticipations } from "@/lib/integrations/amazon-spapi/client";
import { probeAccounts as googleAdsProbeAccounts } from "@/lib/integrations/google-ads/client";
import { extractSaida } from "@/lib/integrations/linx/extract-saida";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { probeAccount } from "@/lib/integrations/meta/client";
import { listOrders } from "@/lib/integrations/wordpress/client";
import { probeAccounts as xAdsProbeAccounts } from "@/lib/integrations/x-ads/client";
import { chatCompletion as xaiChat } from "@/lib/integrations/xai/client";
import { recordActivity } from "@/lib/state/activity";
import { integrationsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * Tests the WooCommerce connection live and persists the status in
 * `data/state/integrations.yaml` (Woo has no OAuth flow, so it never
 * recorded a status and the card in Settings stayed "Available" forever
 * even with the channel operating).
 *
 * Probe: fetches the orders of the last 30 days (same cached call as the
 * sales page). Success records `connected` + row_count; failure records
 * `error` + last_error and rethrows for the ActionButton toast.
 */
export async function probeWooCommerce(): Promise<void> {
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  try {
    const orders = await listOrders({ after: since, perPage: 100 });
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.woocommerce = {
      status: "connected",
      last_synced_at: now,
      last_error: null,
      row_count: orders.length,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "woocommerce",
      detail: `Conexão validada: ${orders.length} pedidos nos últimos 30d.`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.woocommerce = {
      status: "error",
      last_synced_at: null,
      last_error: message.slice(0, 300),
      row_count: null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "woocommerce",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`WooCommerce indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Tests the Meta Ads connection live and persists the honest status in
 * `integrations.yaml`. Reason: the card stayed "Connected" with an EXPIRED
 * token sidecar (stale status from 2026-05-04). The probe replaces the lie
 * with the real state and, on reconnection, revalidates campaign/ads caches.
 */
export async function probeMetaAds(): Promise<void> {
  const now = new Date().toISOString();
  try {
    const { accountId, tokenSource } = await probeAccount();
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.meta = {
      status: "connected",
      last_synced_at: now,
      last_error: null,
      row_count: null,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    // Reconnection must drop the channel's data caches (they may hold stale success).
    revalidateTag("meta-campaigns", "minutes");
    revalidateTag("meta-ads", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "meta",
      detail: `Conexão validada (conta act_${accountId}, token ${tokenSource}).`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.meta = {
      status: "error",
      last_synced_at: null,
      last_error: message.slice(0, 300),
      row_count: null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "meta",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`Meta Ads indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Tests the Mercado Livre connection live and persists the honest status.
 * ATTENTION (known trap): the ML refresh_token ROTATES on every use.
 * That is why the probe uses `listOrders` (same CACHED call as the sales
 * page, tag meli-orders 300s): it adds no rotation beyond the existing one
 * and never wraps the token flow in a retry.
 */
export async function probeMercadoLivre(): Promise<void> {
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  try {
    const orders = await mlListOrders({ since, limit: 50 });
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.mercadolivre = {
      status: "connected",
      last_synced_at: now,
      last_error: null,
      row_count: orders.length,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "mercadolivre",
      detail: `Conexão validada: ${orders.length} pedidos nos últimos 30d.`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.mercadolivre = {
      status: "error",
      last_synced_at: null,
      last_error: message.slice(0, 300),
      row_count: null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "mercadolivre",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`Mercado Livre indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Tests the Linx Microvix connection live and persists the honest status.
 * Cheap probe: `LinxProdutosDepositos` (non-windowed, 1 call, ~2 rows)
 * validates credential + endpoint without paginating the whole ERP catalog.
 * Preserves `last_synced_at`/`row_count` from the real refresh (POST
 * /api/linx/refresh): the probe validates the connection, it does not sync
 * the snapshot.
 */
export async function probeLinx(): Promise<void> {
  const now = new Date().toISOString();
  try {
    const result = await extractSaida({ onlyMethod: "LinxProdutosDepositos" });
    const summary = result[0];
    if (summary?.status !== "ok") {
      throw new Error(summary?.error ?? "extractSaida retornou vazio");
    }
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.linx = {
      status: "connected",
      last_synced_at: integrations.linx?.last_synced_at ?? now,
      last_error: null,
      row_count: integrations.linx?.row_count ?? null,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "linx",
      detail: `Conexão validada: ${summary.count} depósitos via LinxProdutosDepositos.`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.linx = {
      status: "error",
      last_synced_at: integrations.linx?.last_synced_at ?? null,
      last_error: message.slice(0, 300),
      row_count: integrations.linx?.row_count ?? null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "linx",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`Linx Microvix indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Tests the X Ads connection live (1 signed call to `/accounts`) and persists
 * the honest status. Until X approves the app's access to the Ads API, the
 * expected result is 403 UNAUTHORIZED_CLIENT_APPLICATION: the card shows the
 * REAL error instead of a generic "Pending" (runbook kept by the operator).
 */
export async function probeXAds(): Promise<void> {
  const now = new Date().toISOString();
  try {
    const { count, firstAccountId } = await xAdsProbeAccounts();
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.x_ads = {
      status: "connected",
      last_synced_at: now,
      last_error: null,
      row_count: count,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "x_ads",
      detail: `Conexão validada: ${count} conta(s) de anúncios${firstAccountId ? ` (${firstAccountId})` : ""}.`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.x_ads = {
      status: "error",
      last_synced_at: null,
      last_error: message.slice(0, 300),
      row_count: null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "x_ads",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`X Ads indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Tests the Google Ads connection live (1 light call to
 * `customers:listAccessibleCustomers`) and persists the honest status.
 * Validates the full chain: refresh token (OAuth sidecar) + developer token.
 * Expected error until there is a manager account (MCC) with an approved
 * token: DEVELOPER_TOKEN_INVALID (runbook kept by the operator).
 */
export async function probeGoogleAds(): Promise<void> {
  const now = new Date().toISOString();
  try {
    const { count } = await googleAdsProbeAccounts();
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.google_ads = {
      status: "connected",
      last_synced_at: now,
      last_error: null,
      row_count: count,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    revalidateTag("google-ads-campaigns", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "google_ads",
      detail: `Conexão validada: ${count} conta(s) acessíveis.`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.google_ads = {
      status: "error",
      last_synced_at: integrations.google_ads?.last_synced_at ?? null,
      last_error: message.slice(0, 300),
      row_count: null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "google_ads",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`Google Ads indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Tests the Amazon SP-API connection live (1 light call to
 * `getMarketplaceParticipations`) and persists the honest status. Validates
 * the LWA chain (client id/secret + refresh token). Expected error until the
 * own SP-API app is registered/authorized in Seller Central (Developer
 * Profile enrollment, USER ACTION; runbook kept by the operator).
 */
export async function probeAmazon(): Promise<void> {
  const now = new Date().toISOString();
  try {
    const { marketplaces } = await amazonProbeParticipations();
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
    integrations.amazon = {
      status: "connected",
      last_synced_at: now,
      last_error: null,
      row_count: marketplaces,
    };
    await writeYaml("integrations.yaml", integrations, integrationsFileSchema);
    revalidateTag("integrations", "minutes");
    revalidateTag("amazon-orders", "minutes");
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "amazon",
      detail: `Conexão validada: ${marketplaces} marketplace(s) participante(s).`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    const integrations =
      (await readYaml("integrations.yaml", integrationsFileSchema).catch(
        () => null,
      )) ?? {};
    integrations.amazon = {
      status: "error",
      last_synced_at: integrations.amazon?.last_synced_at ?? null,
      last_error: message.slice(0, 300),
      row_count: null,
    };
    await writeYaml(
      "integrations.yaml",
      integrations,
      integrationsFileSchema,
    ).catch(() => {});
    revalidateTag("integrations", "minutes");
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "amazon",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`Amazon SP-API indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Live health check of Google Gemini (HIM/NHE engine) via the keymesh pool.
 * Gemini/xAI are not channels persisted in integrations.yaml (status derives
 * from env presence); the probe validates the key live and returns an honest
 * toast (success or credential/quota error). Records activity for auditing.
 */
export async function probeGemini(): Promise<void> {
  try {
    const { model, latencyMs } = await pingGemini();
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "gemini",
      detail: `Gemini respondeu em ${latencyMs}ms (${model}).`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "gemini",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`Gemini indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}

/**
 * Live health check of xAI Grok (NHE conversational failover). A minimal
 * turn validates the key; a credits/quota error becomes an honest toast.
 */
export async function probeXai(): Promise<void> {
  try {
    const res = await xaiChat({
      messages: [{ role: "user", content: "ping" }],
      maxTokens: 8,
    });
    await recordActivity({
      kind: "integration.refresh",
      actor: "settings",
      target: "xai",
      detail: `xAI Grok respondeu (${res.finishReason ?? "ok"}).`,
    }).catch(() => {});
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    await recordActivity({
      kind: "integration.error",
      actor: "settings",
      target: "xai",
      detail: `Teste de conexão falhou: ${message.slice(0, 160)}`,
    }).catch(() => {});
    throw new Error(`xAI Grok indisponível: ${message.slice(0, 200)}`, {
      cause: err,
    });
  }
}
