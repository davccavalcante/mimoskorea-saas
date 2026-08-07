import { FatalApiError, postCommand } from "./client";
import { getCnpj, getSaida, getSaidaWindow } from "./config";
import { type LinxMethod, SAIDA_METHODS } from "./methods";

/**
 * Saida Lite API paginator.
 *
 * - Nothing is written to disk here. The caller decides what to do with the rows.
 * - Type-safe via TS; no CSV writer.
 */

const PAGE_SAFETY_LIMIT = 200;

function dtUpdateToInicio(s: string | null | undefined): string | null {
  if (!s || typeof s !== "string") return null;
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, d, mo, y, hh, mm, ss] = m;
  return `${y}-${mo}-${d} ${hh}:${mm}:${ss}`;
}

function maxTimestamp(rows: Record<string, unknown>[]): bigint {
  let max = 0n;
  for (const r of rows) {
    const ts = r?.timestamp;
    if (ts === undefined || ts === null) continue;
    try {
      const big = BigInt(String(ts).replace(/[^0-9]/g, "") || "0");
      if (big > max) max = big;
    } catch {
      // ignore non-numeric
    }
  }
  return max;
}

function pickRowDtUpdate(
  rows: Record<string, unknown>[],
  targetTs: bigint,
): string | null {
  for (const r of rows) {
    try {
      if (
        BigInt(String(r.timestamp).replace(/[^0-9]/g, "") || "0") === targetTs
      ) {
        return (r.dt_update as string) ?? null;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export interface ExtractMethodResult {
  method: string;
  count: number;
  pages: number;
  status: "ok" | "partial" | "error";
  error?: string | undefined;
  rows: Record<string, unknown>[];
}

export interface ExtractSaidaOptions {
  onlyMethod?: string | null;
  limit?: number | null;
  responseFormat?: "json" | "xml";
  /** Progress callback (one call per page). */
  onProgress?: (method: string, total: number) => void;
}

async function extractMethod(
  method: LinxMethod,
  opts: ExtractSaidaOptions,
): Promise<ExtractMethodResult> {
  const saida = getSaida();
  const cnpj = getCnpj();
  const window = getSaidaWindow();
  const collected: Record<string, unknown>[] = [];

  let dtInicio = window.inicio;
  let lastTs = 0n;
  let total = 0;
  let pages = 0;
  let lastErr: unknown = null;

  while (pages < PAGE_SAFETY_LIMIT) {
    pages += 1;
    const params: Record<string, string> = {
      chave: saida.chave,
      cnpjEmp: cnpj,
    };
    if (method.windowed) {
      params.dt_update_inicio = dtInicio;
      params.dt_update_fim = window.fim;
    }

    let rows: Record<string, unknown>[];
    try {
      const result = await postCommand({
        user: saida.user,
        pass: saida.pass,
        command: method.name,
        params,
        responseFormat: opts.responseFormat ?? "json",
      });
      rows = result.rows;
    } catch (err) {
      lastErr = err;
      if (err instanceof FatalApiError) {
        if (method.optional) break;
        throw err;
      }
      break;
    }

    if (!rows.length) break;

    const fresh = rows.filter((r) => {
      try {
        return (
          BigInt(String(r.timestamp).replace(/[^0-9]/g, "") || "0") > lastTs
        );
      } catch {
        return true;
      }
    });

    if (!fresh.length) break;

    const slice = opts.limit
      ? fresh.slice(0, Math.max(0, opts.limit - total))
      : fresh;
    collected.push(...slice);
    total += slice.length;

    opts.onProgress?.(method.name, total);

    if (opts.limit && total >= opts.limit) break;
    if (!method.windowed) break;
    if (rows.length < 5000) break;

    const newMax = maxTimestamp(fresh);
    if (newMax <= lastTs) break;
    const nextDt =
      pickRowDtUpdate(fresh, newMax) ||
      ((rows[rows.length - 1]?.dt_update as string) ?? null);
    const nextInicio = dtUpdateToInicio(nextDt);
    if (!nextInicio) break;
    dtInicio = nextInicio;
    lastTs = newMax;
  }

  return {
    method: method.name,
    count: total,
    pages,
    status: lastErr ? "partial" : "ok",
    error: lastErr instanceof Error ? lastErr.message : undefined,
    rows: collected,
  };
}

export async function extractSaida(
  options: ExtractSaidaOptions = {},
): Promise<ExtractMethodResult[]> {
  const methods = options.onlyMethod
    ? SAIDA_METHODS.filter((m) => m.name === options.onlyMethod)
    : SAIDA_METHODS;
  if (!methods.length)
    throw new Error(`Unknown Saida method: ${options.onlyMethod}`);

  const summary: ExtractMethodResult[] = [];
  for (const method of methods) {
    const result = await extractMethod(method, options);
    summary.push(result);
  }
  return summary;
}
