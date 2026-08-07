import { z } from "zod";
import { requireEnv } from "@/lib/env";
import { integrationsFileSchema } from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * Mercado Livre refresh token management.
 *
 * ML tokens last 6h. Whenever `getAccessToken()` is called and the cached
 * token has expired (or on the first call), we exchange the `refresh_token`
 * via `POST /oauth/token` and persist the new refresh in
 * `data/state/integrations.yaml` to survive restarts.
 *
 * Inicial: env `MELI_REFRESH_TOKEN`. Subsequentes: YAML.
 */

const TOKEN_URL = "https://api.mercadolibre.com/oauth/token";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

let cached: CachedToken | null = null;

const tokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
  refresh_token: z.string(),
  scope: z.string().optional(),
  user_id: z.number().optional(),
});

export async function getAccessToken(): Promise<string> {
  if (cached && cached.expiresAt - 60_000 > Date.now()) {
    return cached.accessToken;
  }

  const refreshToken = await readPersistedRefreshToken();
  const clientId = requireEnv("MELI_CLIENT_ID");
  const clientSecret = requireEnv("MELI_CLIENT_SECRET");

  const body = new URLSearchParams();
  body.set("grant_type", "refresh_token");
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);
  body.set("refresh_token", refreshToken);

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`ML OAuth ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = tokenResponseSchema.parse(await res.json());

  cached = {
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  await persistRefreshToken(data.refresh_token);
  return cached.accessToken;
}

async function readPersistedRefreshToken(): Promise<string> {
  // Refresh tokens are not part of the official schema; they live in a
  // dedicated sidecar file to avoid contaminating the public shape.
  const fromYaml = await readSidecar();
  if (fromYaml) return fromYaml;
  // Fallback: env inicial
  return requireEnv("MELI_REFRESH_TOKEN");
}

async function persistRefreshToken(token: string): Promise<void> {
  await writeSidecar(token);
  // Updates the broad status
  const current =
    (await readYaml("integrations.yaml", integrationsFileSchema)) ?? {};
  current.mercadolivre = {
    status: "connected",
    last_synced_at: new Date().toISOString(),
    last_error: null,
    row_count: current.mercadolivre?.row_count ?? null,
  };
  await writeYaml("integrations.yaml", current, integrationsFileSchema);
}

const sidecarSchema = z.object({ refresh_token: z.string() });

async function readSidecar(): Promise<string | null> {
  const data = await readYaml("mercadolivre-token.yaml", sidecarSchema);
  return data?.refresh_token ?? null;
}

async function writeSidecar(token: string): Promise<void> {
  await writeYaml(
    "mercadolivre-token.yaml",
    { refresh_token: token },
    sidecarSchema,
  );
}
