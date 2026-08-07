import { requireApiSession } from "@/lib/auth/guard";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listOrders as wooListOrders } from "@/lib/integrations/wordpress/client";

/**
 * GET /api/sales/report?format=csv|json
 *
 * Exports unified Woo + ML orders of the last 30 days (contains customer PII).
 * Requires an authenticated session.
 */
export async function GET(req: Request) {
  const gate = await requireApiSession(req);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "csv";
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [woo, ml] = await Promise.all([
    wooListOrders({ after: since, perPage: 100 }).catch(() => []),
    mlListOrders({ since, limit: 50 }).catch(() => []),
  ]);

  const rows = [
    ...woo.map((o) => ({
      channel: "woocommerce",
      id: String(o.id),
      status: o.status,
      customer: o.billing
        ? `${o.billing.first_name} ${o.billing.last_name}`.trim()
        : "",
      total: Number(o.total),
      currency: o.currency,
      date: o.date_created,
    })),
    ...ml.map((o) => ({
      channel: "mercadolivre",
      id: String(o.id),
      status: o.status,
      customer: o.buyer?.nickname ?? "",
      total: Number(o.total_amount),
      currency: o.currency_id,
      date: o.date_created,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const filename = `sales-${new Date().toISOString().slice(0, 10)}.${format}`;

  if (format === "json") {
    return new Response(JSON.stringify(rows, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  // CSV (RFC 4180): escapes quotes + wraps in quotes when it contains a comma/quote/newline.
  const headers = [
    "channel",
    "id",
    "status",
    "customer",
    "total",
    "currency",
    "date",
  ];
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(
      headers
        .map((h) => csvCell(String((r as Record<string, unknown>)[h] ?? "")))
        .join(","),
    );
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

function csvCell(s: string): string {
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
