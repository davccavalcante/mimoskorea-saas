import type { Metadata } from "next";
import { connection } from "next/server";
import { DashboardHero } from "@/components/dashboard/dashboard-hero";
import { LivePulse } from "@/components/dashboard/live-pulse";
import {
  PipelineBoard,
  type PipelineCard,
  type PipelineColumn,
} from "@/components/dashboard/pipeline-board";
import { DashboardPreviewBar } from "@/components/dashboard/preview-bar";
import { AnaliseDashboard } from "@/components/dashboard/sectors/analise-dashboard";
import { LogisticaDashboard } from "@/components/dashboard/sectors/logistica-dashboard";
import { MarketingDashboard } from "@/components/dashboard/sectors/marketing-dashboard";
import { VendasDashboard } from "@/components/dashboard/sectors/vendas-dashboard";
import type { WeeklyOrdersDatum } from "@/components/dashboard/weekly-orders-chart";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { getSession } from "@/lib/auth/server";
import {
  listAllCampaigns,
  totalsAcross,
} from "@/lib/integrations/marketing/aggregate";
import { listOrders as mlListOrders } from "@/lib/integrations/mercadolivre/client";
import { listOrders as wooListOrders } from "@/lib/integrations/wordpress/client";
import { tasksFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Visão executiva unificada da Mimos Korea Design: vendas, anúncios, estoque e financeiro em tempo real.",
};

/** Order normalized from the sales channels for the dashboard aggregates. */
type DashOrder = {
  channel: "wordpress" | "mercadolivre";
  number: string;
  status: string;
  totalBrl: number;
  date: Date;
};

// Statuses that remove the order from any metric (cancelled/refunded/failed).
const WOO_CANCELLED = new Set([
  "cancelled",
  "refunded",
  "failed",
  "trash",
  "checkout-draft",
]);
const ML_CANCELLED = new Set(["cancelled", "invalid"]);

// "Paid" = payment confirmed on the channel. Woo: processing (paid, awaiting
// fulfillment) and completed (done). ML: paid (payment cycle).
function isPaid(o: DashOrder): boolean {
  return o.channel === "wordpress"
    ? o.status === "processing" || o.status === "completed"
    : o.status === "paid";
}

function isCancelled(o: DashOrder): boolean {
  return o.channel === "wordpress"
    ? WOO_CANCELLED.has(o.status)
    : ML_CANCELLED.has(o.status);
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function fmtBrl(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function cardsFor(list: DashOrder[]): PipelineCard[] {
  return list.slice(0, 4).map((o) => ({
    id: `${o.channel}-${o.number}`,
    title: `Pedido #${o.number}`,
    description: `${fmtBrl(o.totalBrl)} · ${
      o.channel === "wordpress" ? "WooCommerce" : "Mercado Livre"
    }`,
    channel: o.channel,
    dueLabel: o.date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }),
  }));
}

const SECTOR_PANELS = {
  vendas: VendasDashboard,
  marketing: MarketingDashboard,
  logistica: LogisticaDashboard,
  analise: AnaliseDashboard,
} as const;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string }>;
}) {
  await connection();

  // Per-sector dashboard: each profile has its dedicated panel. Owner and
  // Administration see the full executive panel (below); the other sectors
  // see only theirs (data of their domain, without touching the others).
  const session = await getSession();
  const sector = session?.sector;
  const isAdmin = session?.role === "owner" || sector === "administracao";

  // Admin preview: `?perfil=<sector>` lets the admin see any sector's panel
  // (what that profile sees) without switching sessions. The preview bar
  // (admin-only) makes it visible and allows returning to the executive view.
  const sp = await searchParams;
  if (isAdmin && sp.perfil && sp.perfil in SECTOR_PANELS) {
    const perfil = sp.perfil as keyof typeof SECTOR_PANELS;
    const Panel = SECTOR_PANELS[perfil];
    return (
      <>
        <div className="pt-2">
          <DashboardPreviewBar current={perfil} />
        </div>
        <Panel />
      </>
    );
  }

  if (!isAdmin && sector) {
    const Panel = SECTOR_PANELS[sector];
    if (Panel) return <Panel />;
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const since30 = new Date(now.getTime() - 30 * 86_400_000);
  // Single fetch window: covers the pipeline's 30 days AND the current month.
  const since = (since30 < startOfMonth ? since30 : startOfMonth).toISOString();
  const since7 = new Date(now.getTime() - 7 * 86_400_000);

  const [wooOrders, mlOrders, campaignResults, tasksFile] = await Promise.all([
    wooListOrders({ after: since, perPage: 100 }).catch(() => []),
    mlListOrders({ since, limit: 50 }).catch(() => []),
    listAllCampaigns().catch(() => []),
    readYamlSafe("tasks.yaml", tasksFileSchema),
  ]);

  const orders: DashOrder[] = [
    ...wooOrders.map((o) => ({
      channel: "wordpress" as const,
      number: o.number,
      status: o.status,
      totalBrl: Number(o.total) || 0,
      date: new Date(o.date_created),
    })),
    ...mlOrders.map((o) => ({
      channel: "mercadolivre" as const,
      number: String(o.id),
      status: o.status,
      totalBrl: o.total_amount,
      date: new Date(o.date_created),
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const hasSales = wooOrders.length > 0 || mlOrders.length > 0;
  const active = orders.filter((o) => !isCancelled(o));

  // Orders of the week: count per calendar day, last 7 days.
  const weeklyOrders: WeeklyOrdersDatum[] | undefined = hasSales
    ? Array.from({ length: 7 }, (_, i) => {
        const day = new Date(now);
        day.setDate(day.getDate() - (6 - i));
        day.setHours(0, 0, 0, 0);
        const next = new Date(day);
        next.setDate(day.getDate() + 1);
        return {
          day: WEEKDAYS[day.getDay()] ?? "",
          count: active.filter((o) => o.date >= day && o.date < next).length,
          isLive: i === 6,
        };
      })
    : undefined;

  // Revenue of the month: only orders with confirmed payment.
  const paidMonth = active.filter((o) => isPaid(o) && o.date >= startOfMonth);
  const monthRevenue = paidMonth.reduce((sum, o) => sum + o.totalBrl, 0);

  // Aggregate ROAS: 7d sales revenue / 7d ads spend (the per-channel
  // insights window). Per-platform ROAS is not computable today (Meta does
  // not return attributed revenue, revenue_brl null), so the sales/ads
  // aggregate is the only ROAS with both terms traceable to a real source.
  const adTotals = totalsAcross(campaignResults);
  const revenue7d = active
    .filter((o) => isPaid(o) && o.date >= since7)
    .reduce((sum, o) => sum + o.totalBrl, 0);
  const roasValue = adTotals.spend > 0 ? revenue7d / adTotals.spend : undefined;
  const roas =
    roasValue !== undefined
      ? {
          // Arc scale: 5x = full arc (the real number sits in the center).
          value: Math.min(100, (roasValue / 5) * 100),
          formattedValue: `${roasValue.toLocaleString("pt-BR", {
            maximumFractionDigits: 2,
          })}×`,
        }
      : undefined;

  const tasksInProgress = tasksFile
    ? tasksFile.tasks.filter((t) => t.status === "doing").length
    : undefined;

  const liveList = [
    wooOrders.length > 0 ? "Woo" : null,
    mlOrders.length > 0 ? "ML" : null,
    campaignResults.some((r) => r.channel === "meta" && r.ok) ? "Meta" : null,
  ].filter((c): c is string => c !== null);
  const liveChannels = liveList.length > 0 ? liveList.join(" + ") : undefined;

  // Pipeline: stages with a real source in the channels. Woo processing +
  // ML paid -> Paid; Woo completed -> Delivered. Picking/Shipping are not
  // exposed by the APIs consumed today (ML shipping.status is not captured),
  // and we say so.
  const paidOrders = active.filter((o) =>
    o.channel === "wordpress" ? o.status === "processing" : o.status === "paid",
  );
  const deliveredOrders = active.filter(
    (o) => o.channel === "wordpress" && o.status === "completed",
  );
  const pipelineColumns: PipelineColumn[] | undefined = hasSales
    ? [
        {
          id: "paid",
          label: "Pago",
          count: paidOrders.length,
          isLive: paidOrders.length > 0,
          items: cardsFor(paidOrders),
          emptyMessage: "Sem pedidos neste estágio nos últimos 30 dias.",
        },
        {
          id: "picking",
          label: "Em separação",
          emptyMessage:
            "Os canais conectados não expõem o estágio de separação.",
        },
        {
          id: "shipped",
          label: "Enviado",
          emptyMessage: "Status de envio ainda não sincronizado dos canais.",
        },
        {
          id: "delivered",
          label: "Entregue",
          count: deliveredOrders.length,
          isLive: deliveredOrders.length > 0,
          items: cardsFor(deliveredOrders),
          emptyMessage: "Sem pedidos neste estágio nos últimos 30 dias.",
        },
      ]
    : undefined;

  return (
    <>
      {isAdmin ? (
        <div className="pt-2">
          <DashboardPreviewBar current="" />
        </div>
      ) : null}

      <PageHeader
        eyebrow="Painel executivo"
        title="Dashboard"
        description="Pulso unificado de vendas, anúncios, estoque e operação. Os dados aparecerão automaticamente conforme as integrações forem conectadas."
        meta={
          <LivePulse
            active={Boolean(liveChannels)}
            lastUpdated={liveChannels ?? "aguardando integração"}
          />
        }
      />

      <Section className="pt-4">
        <DashboardHero
          weeklyOrders={weeklyOrders}
          roas={roas}
          tasksInProgress={tasksInProgress}
          monthRevenueText={hasSales ? fmtBrl(monthRevenue) : undefined}
          monthRevenueCaption={
            hasSales ? `${paidMonth.length} pedidos pagos` : undefined
          }
          liveChannels={liveChannels}
        />
      </Section>

      <Section
        title="Pipeline de pedidos"
        description="Pedidos consolidados por estágio de atendimento, em todos os canais."
      >
        <PipelineBoard columns={pipelineColumns} />
      </Section>
    </>
  );
}
