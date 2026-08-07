import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listOrders as wooListOrders } from "@/lib/integrations/wordpress/client";

/**
 * Fetchers/normalizers shared by the sector panels (Sales, Logistics).
 * Same "paid"/"cancelled" semantics as the executive dashboard, extracted
 * to avoid duplicating the logic across panels. Every number traces to real
 * Woo/ML data (constitution #4).
 */
export type DashOrder = {
  channel: "wordpress" | "mercadolivre";
  number: string;
  status: string;
  totalBrl: number;
  date: Date;
  customer: string;
};

const WOO_CANCELLED = new Set([
  "cancelled",
  "refunded",
  "failed",
  "trash",
  "checkout-draft",
]);
const ML_CANCELLED = new Set(["cancelled", "invalid"]);

export function isPaid(o: DashOrder): boolean {
  return o.channel === "wordpress"
    ? o.status === "processing" || o.status === "completed"
    : o.status === "paid";
}

export function isCancelled(o: DashOrder): boolean {
  return o.channel === "wordpress"
    ? WOO_CANCELLED.has(o.status)
    : ML_CANCELLED.has(o.status);
}

/** Normalized Woo + ML orders from the last `sinceDays` days, newest first. */
export async function fetchOrders(sinceDays = 30): Promise<DashOrder[]> {
  const since = new Date(Date.now() - sinceDays * 86_400_000).toISOString();
  const [woo, ml] = await Promise.all([
    wooListOrders({ after: since, perPage: 100 }).catch(() => []),
    mlListOrders({ since, limit: 50 }).catch(() => []),
  ]);
  const orders: DashOrder[] = [
    ...woo.map((o) => ({
      channel: "wordpress" as const,
      number: o.number,
      status: o.status,
      totalBrl: Number(o.total) || 0,
      date: new Date(o.date_created),
      customer: o.billing
        ? `${o.billing.first_name} ${o.billing.last_name}`.trim() || "—"
        : "—",
    })),
    ...ml.map((o) => ({
      channel: "mercadolivre" as const,
      number: String(o.id),
      status: o.status,
      totalBrl: o.total_amount,
      date: new Date(o.date_created),
      customer: o.buyer?.nickname || "—",
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
  return orders;
}

export function fmtBrl(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Order count per calendar day, last 7 days (for the chart). */
export function weeklyBuckets(
  orders: DashOrder[],
): { day: string; count: number; isLive: boolean }[] {
  const now = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (6 - i));
    day.setHours(0, 0, 0, 0);
    const next = new Date(day);
    next.setDate(day.getDate() + 1);
    return {
      day: WEEKDAYS[day.getDay()] ?? "",
      count: orders.filter((o) => o.date >= day && o.date < next).length,
      isLive: i === 6,
    };
  });
}
