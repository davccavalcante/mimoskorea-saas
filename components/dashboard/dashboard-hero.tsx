import { KpiStat } from "./kpi-stat";
import { LivePulse } from "./live-pulse";
import { SemicircleGauge } from "./semicircle-gauge";
import {
  WeeklyOrdersChart,
  type WeeklyOrdersDatum,
} from "./weekly-orders-chart";

export type DashboardHeroProps = {
  /** Orders-per-day series (last 7 days). Absent → skeleton. */
  weeklyOrders?: WeeklyOrdersDatum[] | undefined;
  /** Aggregated ROAS (sales ÷ ads). value already on the arc's 0–100 scale. */
  roas?: { value: number; formattedValue: string } | undefined;
  tasksInProgress?: number | undefined;
  /** Pre-formatted monthly revenue (e.g. "R$ 1.234,56"). */
  monthRevenueText?: string | undefined;
  monthRevenueCaption?: string | undefined;
  /** Channels answering live (e.g. "Woo + ML + Meta"). */
  liveChannels?: string | undefined;
};

/**
 * Layer: the Dashboard hero block.
 * Primary surface (#F6F7ED) — highlights the main KPIs.
 *
 * No props → every component in its empty state (no fake numbers).
 * The page fetches the channels' real aggregates and passes them via props.
 */
export function DashboardHero({
  weeklyOrders,
  roas,
  tasksInProgress,
  monthRevenueText,
  monthRevenueCaption,
  liveChannels,
}: DashboardHeroProps = {}) {
  return (
    <div className="mkd-enter overflow-hidden rounded-2xl bg-surface-muted">
      {/* Layer: hero header (title + live status + inline actions) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-6 pt-5 md:px-8">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold tracking-tight">
            Visão geral
          </h2>
          <span aria-hidden className="hidden h-3 w-px bg-border md:block" />
          <LivePulse
            active={Boolean(liveChannels)}
            lastUpdated={liveChannels ?? "aguardando integração"}
          />
        </div>
        <span className="text-[11px] text-muted-foreground num-tabular">
          Período: últimos 7 dias
        </span>
      </div>

      {/* Layer: hero content */}
      <div className="grid grid-cols-1 gap-8 p-6 md:grid-cols-12 md:gap-6 md:p-8">
        {/* Bar chart: orders of the week */}
        <div className="md:col-span-5">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-sm font-medium">Pedidos da semana</span>
            <span className="text-[11px] text-muted-foreground">ao vivo</span>
          </div>
          <WeeklyOrdersChart data={weeklyOrders} />
        </div>

        {/* Gauge: aggregate ROAS (sales / ads) */}
        <div
          className="flex items-center justify-center md:col-span-3"
          style={{ animationDelay: "60ms" }}
        >
          <SemicircleGauge
            value={roas?.value}
            formattedValue={roas?.formattedValue}
            label="ROAS agregado · vendas ÷ ads (7d)"
          />
        </div>

        {/* KPI: Tarefas em andamento */}
        <div className="flex items-center md:col-span-2">
          <KpiStat
            label="Tarefas em andamento"
            value={tasksInProgress}
            href="/ops/tasks"
            size="lg"
          />
        </div>

        {/* KPI: revenue of the month */}
        <div className="flex items-center md:col-span-2">
          <KpiStat
            label="Receita do mês"
            valueText={monthRevenueText}
            caption={monthRevenueCaption}
            href="/finance/cashflow"
            size="lg"
          />
        </div>
      </div>
    </div>
  );
}
