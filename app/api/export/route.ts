import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireApiSession } from "@/lib/auth/guard";
import { readYaml } from "@/lib/state/yaml";
import {
  activityFileSchema,
  auditFileSchemaPlaceholder,
  integrationsFileSchema,
  physicalStoresMonthFileSchema,
} from "./schemas";

/**
 * GET /api/export?file=<id>
 *
 * Exports snapshots/state (includes integration metadata and audit PII).
 * Requires an authenticated session; see `requireApiSession`.
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const file = url.searchParams.get("file") ?? "";

  switch (file) {
    case "linx-products": {
      const path = join(
        process.cwd(),
        "data",
        "snapshots",
        "linx-products.ndjson",
      );
      try {
        const raw = await readFile(path, "utf8");
        return new Response(raw, {
          headers: {
            "Content-Type": "application/x-ndjson",
            "Content-Disposition":
              'attachment; filename="linx-products.ndjson"',
          },
        });
      } catch {
        return Response.json(
          { ok: false, error: "snapshot ausente" },
          { status: 404 },
        );
      }
    }
    case "integrations": {
      const data = await readYaml("integrations.yaml", integrationsFileSchema);
      return jsonDownload("integrations.json", data ?? {});
    }
    case "physical-stores": {
      const month = new Date().toISOString().slice(0, 7);
      const data = await readYaml(
        `physical-stores/${month}.yaml`,
        physicalStoresMonthFileSchema,
      );
      return jsonDownload(
        `physical-stores-${month}.json`,
        data ?? { month, entries: [] },
      );
    }
    case "ai-audit": {
      const day = new Date().toISOString().slice(0, 10);
      const data = await readYaml(
        `ai-audit/${day}.yaml`,
        auditFileSchemaPlaceholder,
      );
      return jsonDownload(
        `ai-audit-${day}.json`,
        data ?? { date: day, entries: [] },
      );
    }
    case "activity": {
      const data = await readYaml("activity.yaml", activityFileSchema);
      return jsonDownload("activity.json", data ?? { entries: [] });
    }
    default:
      return Response.json(
        { ok: false, error: "file inválido" },
        { status: 400 },
      );
  }
}

function jsonDownload(name: string, data: unknown): Response {
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}
