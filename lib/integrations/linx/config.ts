import { requireEnv } from "@/lib/env";

/**
 * Linx Microvix client configuration.
 *
 * `requireEnv` throws if the Linx phase is active but the env is not filled in.
 */

export interface LinxApiCredentials {
  user: string;
  pass: string;
  chave: string;
  label: "saida";
}

export function getEndpoint(): string {
  return requireEnv("LINX_ENDPOINT");
}

export function getCnpj(): string {
  return requireEnv("LINX_CNPJ");
}

export function getSaida(): LinxApiCredentials {
  return {
    user: requireEnv("LINX_SAIDA_USER"),
    pass: requireEnv("LINX_SAIDA_PASS"),
    chave: requireEnv("LINX_SAIDA_KEY"),
    label: "saida",
  };
}

export function getSaidaWindow(): { inicio: string; fim: string } {
  return {
    inicio: "1900-01-01 00:00:00",
    fim: new Date().toISOString().slice(0, 19).replace("T", " "),
  };
}
