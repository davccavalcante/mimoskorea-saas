import { revalidateTag } from "next/cache";
import type { z } from "zod";
import { requireApiSession } from "@/lib/auth/guard";
import {
  physicalStoreEntrySchema,
  physicalStoresMonthFileSchema,
} from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * GET /api/state/physical-stores?month=YYYY-MM
 * POST /api/state/physical-stores  body: PhysicalStoreEntry
 *
 * Requires an authenticated session (state read + finance write).
 */

const postBodySchema = physicalStoreEntrySchema.omit({ entered_at: true });

export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const month =
    url.searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return Response.json(
      { ok: false, error: "month inválido (YYYY-MM)" },
      { status: 400 },
    );
  }
  const file = await readYaml(
    `physical-stores/${month}.yaml`,
    physicalStoresMonthFileSchema,
  );
  return Response.json({ ok: true, file: file ?? { month, entries: [] } });
}

export async function POST(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON inválido" },
      { status: 400 },
    );
  }

  const parsed = postBodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "payload inválido", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const entry = { ...parsed.data, entered_at: new Date().toISOString() };
  const month = entry.date.slice(0, 7);
  const path = `physical-stores/${month}.yaml`;

  const current =
    (await readYaml(path, physicalStoresMonthFileSchema)) ??
    physicalStoresMonthFileSchema.parse({ month, entries: [] });
  current.entries.push(entry);
  await writeYaml(path, current, physicalStoresMonthFileSchema);
  revalidateTag("physical-stores", "minutes");

  return Response.json({
    ok: true,
    entry,
    total_entries: current.entries.length,
  });
}

export type _Schemas = z.infer<typeof postBodySchema>;
