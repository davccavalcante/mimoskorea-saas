import {
  ArrowRight,
  Package,
  Truck,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { fetchOrders, fmtBrl, isCancelled } from "@/lib/dashboard/sector-data";
import { loadProductsSnapshot } from "@/lib/integrations/linx/snapshot";

/**
 * The Logistics sector panel: orders to dispatch, catalog (Linx), and
 * shortcuts to the stock/shipping tools. "To ship" orders = Woo processing +
 * ML paid (paid, awaiting fulfilment). The catalog comes from the Linx snapshot.
 */
export async function LogisticaDashboard() {
  const [orders, snapshot] = await Promise.all([
    fetchOrders(30),
    loadProductsSnapshot().catch(() => []),
  ]);
  const active = orders.filter((o) => !isCancelled(o));
  const toShip = active.filter((o) =>
    o.channel === "wordpress" ? o.status === "processing" : o.status === "paid",
  );
  const delivered = active.filter(
    (o) => o.channel === "wordpress" && o.status === "completed",
  );

  const totalSkus = snapshot.length;
  const activeSkus = snapshot.filter((p) => p.desativado !== "S").length;

  // Top catalog departments (to convey the logistics mix).
  const setorCount = new Map<string, number>();
  for (const p of snapshot) {
    if (p.desativado === "S") continue;
    const k = p.desc_setor || "—";
    setorCount.set(k, (setorCount.get(k) ?? 0) + 1);
  }
  const topSetores = [...setorCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <>
      <PageHeader
        eyebrow="Setor Logística"
        title="Painel de Logística"
        description="Pedidos a despachar, catálogo e ferramentas de estoque e envio. Sem interferir em marketing ou financeiro."
        meta={
          <Badge variant="secondary" className="text-xs">
            {toShip.length} a enviar
          </Badge>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="A despachar"
              valueText={toShip.length.toLocaleString("pt-BR")}
              caption="pagos aguardando envio"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Entregues (30d)"
              valueText={delivered.length.toLocaleString("pt-BR")}
              caption="concluídos"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="SKUs no catálogo"
              valueText={totalSkus.toLocaleString("pt-BR")}
              caption="cadastro Linx"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="SKUs ativos"
              valueText={activeSkus.toLocaleString("pt-BR")}
              caption="não desativados"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Pedidos a despachar"
        description="Pagos, aguardando separação e envio (Woo processing + ML paid)."
      >
        <Block padded={false} className="overflow-hidden">
          {toShip.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhum pedido aguardando envio.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Pedido</th>
                    <th className="px-4 py-2 font-medium">Canal</th>
                    <th className="px-4 py-2 font-medium">Cliente</th>
                    <th className="px-4 py-2 text-right font-medium">Total</th>
                    <th className="px-4 py-2 font-medium">Data</th>
                  </tr>
                </thead>
                <tbody>
                  {toShip.slice(0, 10).map((o) => (
                    <tr
                      key={`${o.channel}-${o.number}`}
                      className="border-b border-border/50"
                    >
                      <td className="px-4 py-2 font-mono text-xs">
                        #{o.number}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {o.channel === "wordpress"
                          ? "WooCommerce"
                          : "Mercado Livre"}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-2 text-xs">
                        {o.customer}
                      </td>
                      <td className="px-4 py-2 text-right font-medium">
                        {fmtBrl(o.totalBrl)}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {o.date.toLocaleDateString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>

      <Section title="Mix do catálogo" className="pt-2">
        <Block>
          {topSetores.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Snapshot Linx vazio.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {topSetores.map(([setor, count]) => (
                <Badge key={setor} variant="outline" className="text-xs">
                  {setor} · {count.toLocaleString("pt-BR")}
                </Badge>
              ))}
            </div>
          )}
        </Block>
      </Section>

      <Section title="Ferramentas de logística" className="pt-2">
        <div className="grid gap-3 sm:grid-cols-3">
          <ToolLink
            href="/logistics/inventory"
            icon={Package}
            label="Inventário"
            desc="Estoque por SKU (Woo)."
          />
          <ToolLink
            href="/logistics/forecast"
            icon={Warning}
            label="Previsão de ruptura"
            desc="Risco de stockout (bayes)."
          />
          <ToolLink
            href="/logistics/shipments"
            icon={Truck}
            label="Envios"
            desc="Postados e em trânsito."
          />
        </div>
      </Section>
    </>
  );
}

function ToolLink({
  href,
  icon: Icon,
  label,
  desc,
}: {
  href: string;
  icon: typeof Truck;
  label: string;
  desc: string;
}) {
  return (
    <Link href={href} className="block focus:outline-none">
      <Block className="flex h-full items-start gap-3 transition hover:border-foreground/40">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="flex flex-col">
          <span className="flex items-center gap-1 text-sm font-semibold">
            {label}
            <ArrowRight className="size-3 text-muted-foreground" aria-hidden />
          </span>
          <span className="text-xs text-muted-foreground">{desc}</span>
        </div>
      </Block>
    </Link>
  );
}
