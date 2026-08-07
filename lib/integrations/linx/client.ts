import { XMLParser } from "fast-xml-parser";
import { getEndpoint } from "./config";

/**
 * Linx Microvix HTTP client.
 *
 * B2C WebService XML envelope, throttle (350 ms), exponential retry, and
 * `parseResponse`/`normalizeRows` heuristics.
 */

const REQUEST_TIMEOUT_MS = 60_000;
const THROTTLE_MS = 350;
const MAX_RETRIES = 5;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: false,
  parseTagValue: false,
  trimValues: true,
});

function escapeXml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface BuildEnvelopeArgs {
  user: string;
  pass: string;
  command: string;
  params: Record<string, string | number | undefined | null>;
  responseFormat?: "json" | "xml";
}

export function buildEnvelope({
  user,
  pass,
  command,
  params,
  responseFormat = "json",
}: BuildEnvelopeArgs): string {
  const paramXml = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(
      ([k, v]) =>
        `      <Parameter id="${escapeXml(k)}">${escapeXml(v)}</Parameter>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<LinxMicrovix>
  <Authentication user="${escapeXml(user)}" password="${escapeXml(pass)}"/>
  <ResponseFormat>${escapeXml(responseFormat)}</ResponseFormat>
  <Command>
    <Name>${escapeXml(command)}</Name>
    <Parameters>
${paramXml}
    </Parameters>
  </Command>
</LinxMicrovix>`;
}

let lastCallAt = 0;
async function throttle(): Promise<void> {
  const now = Date.now();
  const wait = Math.max(0, lastCallAt + THROTTLE_MS - now);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCallAt = Date.now();
}

const sleep = (ms: number): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));

export class FatalApiError extends Error {
  body?: string | undefined;
  constructor(message: string, body?: string) {
    super(message);
    this.name = "FatalApiError";
    this.body = body?.slice(0, 2000);
  }
}

function detectLinxError(text: string): string | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (/responsedata|responsev2|<results|"results"/i.test(trimmed)) return null;
  const m = trimmed.match(
    /<(?:Error|Erro|Mensagem|Message)[^>]*>([\s\S]*?)<\//i,
  );
  if (m) return m[1]!.trim().slice(0, 500);
  if (/^\s*<\?xml[\s\S]*<(?:Error|Erro|Fault)/i.test(trimmed)) {
    return trimmed.slice(0, 500);
  }
  return null;
}

function parseResponse(
  rawText: string,
  responseFormat: "json" | "xml",
): Record<string, unknown>[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  if (responseFormat === "json") {
    try {
      const parsed = JSON.parse(trimmed);
      return normalizeRows(parsed);
    } catch {
      // fall through to xml
    }
  }
  const parsed = xmlParser.parse(trimmed) as unknown;
  return normalizeRows(parsed);
}

function normalizeRows(payload: unknown): Record<string, unknown>[] {
  if (payload === null || payload === undefined) return [];
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;
  const v2 = (obj.ResponseV2 as Record<string, unknown> | undefined)
    ?.ResponseData as Record<string, unknown> | undefined;
  if (Array.isArray(v2?.Results))
    return v2!.Results as Record<string, unknown>[];
  if (v2?.Results && typeof v2.Results === "object")
    return [v2.Results as Record<string, unknown>];
  const root = (obj.LinxMicrovix ??
    obj.linxmicrovix ??
    obj.Response ??
    obj) as Record<string, unknown>;
  const candidates = [
    "ResponseData",
    "Results",
    "Result",
    "Records",
    "Record",
    "Row",
    "Rows",
    "data",
    "items",
  ];
  for (const key of candidates) {
    const v = root[key];
    if (Array.isArray(v)) return v as Record<string, unknown>[];
    if (v && typeof v === "object") {
      for (const inner of candidates) {
        const w = (v as Record<string, unknown>)[inner];
        if (Array.isArray(w)) return w as Record<string, unknown>[];
      }
      return [v as Record<string, unknown>];
    }
  }
  if (Object.keys(obj).length === 1) {
    const only = Object.values(obj)[0];
    if (Array.isArray(only)) return only as Record<string, unknown>[];
    if (only && typeof only === "object") return normalizeRows(only);
  }
  return [];
}

export interface PostCommandResult {
  rows: Record<string, unknown>[];
  raw: string;
}

export async function postCommand({
  user,
  pass,
  command,
  params,
  responseFormat = "json",
}: BuildEnvelopeArgs): Promise<PostCommandResult> {
  const body = buildEnvelope({ user, pass, command, params, responseFormat });
  const endpoint = getEndpoint();
  let attempt = 0;
  let lastErr: unknown;

  while (attempt < MAX_RETRIES) {
    attempt += 1;
    await throttle();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "text/xml; charset=utf-8",
          Accept: "application/json,text/xml,*/*",
        },
        body,
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const text = await res.text();

      if (res.status === 401 || res.status === 403) {
        throw new FatalApiError(
          `HTTP ${res.status} on ${command} — key/credentials or IP not authorized.`,
          text,
        );
      }

      if (res.status === 429 || res.status >= 500) {
        const wait = 2 ** (attempt - 1) * 1000;
        lastErr = new Error(
          `HTTP ${res.status} on ${command}; retrying in ${wait}ms`,
        );
        await sleep(wait);
        continue;
      }

      if (!res.ok) {
        throw new FatalApiError(`HTTP ${res.status} on ${command}`, text);
      }

      const linxErr = detectLinxError(text);
      if (linxErr) {
        throw new FatalApiError(
          `Linx error payload on ${command}: ${linxErr}`,
          text,
        );
      }

      const rows = parseResponse(text, responseFormat);
      return { rows, raw: text };
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof FatalApiError) throw err;
      const wait = 2 ** (attempt - 1) * 1000;
      lastErr = err;
      if (attempt < MAX_RETRIES) await sleep(wait);
    }
  }
  throw lastErr ?? new Error(`Failed after ${MAX_RETRIES} retries`);
}
