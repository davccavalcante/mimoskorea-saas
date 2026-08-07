import Link from "next/link";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { Badge } from "@/components/ui/badge";
import type {
  MarketingCampaign,
  MarketingChannel,
} from "@/lib/integrations/marketing/types";

/**
 * Channel-to-detail-route map. Only Meta has a detail page today; other
 * channels render the name as plain text (no per-campaign page built).
 */
const DETAIL_PATHS: Partial<Record<MarketingChannel, (id: string) => string>> =
  {
    meta: (id) => `/marketing/meta/${encodeURIComponent(id)}`,
  };

/**
 * Campaign table reused across the per-channel pages and the unified view.
 * Shows no empty columns — `null` fields become an honest `—`.
 */
export function CampaignsTable({
  campaigns,
  emptyChannels,
  emptyMessage,
}: {
  campaigns: MarketingCampaign[];
  emptyChannels: string[];
  emptyMessage: string;
}) {
  if (campaigns.length === 0) {
    return (
      <IntegrationEmpty
        channels={emptyChannels}
        message={emptyMessage}
        className="border-0 py-16"
      />
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Campanha</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium text-right">Spend</th>
            <th className="px-4 py-2 font-medium text-right">Impressões</th>
            <th className="px-4 py-2 font-medium text-right">Cliques</th>
            <th className="px-4 py-2 font-medium text-right">CTR</th>
            <th className="px-4 py-2 font-medium text-right">CPM</th>
            <th className="px-4 py-2 font-medium text-right">Conv.</th>
            <th className="px-4 py-2 font-medium text-right">ROAS</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => {
            const detailHref = DETAIL_PATHS[c.channel]?.(c.id);
            return (
              <tr
                key={`${c.channel}-${c.id}`}
                className="border-b border-border/50 transition hover:bg-muted/30"
              >
                <td className="max-w-[280px] truncate px-4 py-2" title={c.name}>
                  {detailHref ? (
                    <Link href={detailHref} className="hover:underline">
                      {c.name}
                    </Link>
                  ) : (
                    c.name
                  )}
                </td>
                <td className="px-4 py-2">
                  <Badge variant="outline" className="text-xs">
                    {c.status}
                  </Badge>
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtMoney(c.spend_brl)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtInt(c.impressions)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtInt(c.clicks)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtPct(c.ctr)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtMoney(c.cpm)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtInt(c.conversions)}
                </td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {fmtRoas(c.roas)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function fmtMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("pt-BR");
}
function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${n.toFixed(2)}%`;
}
function fmtRoas(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${n.toFixed(2)}x`;
}
