import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { fetchOrders } from "@/lib/dashboard/sector-data";
import { loadProductsSnapshotMeta } from "@/lib/integrations/linx/snapshot";
import { alertsFileSchema } from "@/lib/state/types";
import { readYamlSafe } from "@/lib/state/yaml";

export const metadata: Metadata = { title: "Logística" };

const WOO_TO_SHIP = new Set(["processing", "on-hold"]);

const links = [
  {
    href: "/logistics/linx",
    title: "Linx (ERP)",
    desc: "Painel do snapshot do catálogo + refresh manual.",
  },
  {
    href: "/logistics/inventory",
    title: "Estoque",
    desc: "KPIs por depósito + setores.",
  },
  {
    href: "/logistics/forecast",
    title: "Previsão de demanda e ruptura",
    desc: "Top SKUs Woo+ML: projeção 30/60/90d + risco de ruptura bayesiano.",
  },
  {
    href: "/logistics/shipments",
    title: "Envios",
    desc: "Fila a despachar (Woo) + status agregado Woo+ML 30d.",
  },
  {
    href: "/logistics/alerts",
    title: "Alertas",
    desc: "Regras configuradas em data/state/alerts.yaml.",
  },
  {
    href: "/products/stock-sync",
    title: "Sync cross-canal",
    desc: "Matriz SKU × canal: divergências.",
  },
];

export default async function LogisticsPage() {
  await connection();
  const [meta, orders, alertsFile] = await Promise.all([
    loadProductsSnapshotMeta(),
    fetchOrders(30),
    readYamlSafe("alerts.yaml", alertsFileSchema),
  ]);
  const toShip = orders.filter(
    (o) => o.channel === "wordpress" && WOO_TO_SHIP.has(o.status),
  ).length;
  const activeAlerts = (alertsFile?.rules ?? []).filter(
    (r) => r.enabled,
  ).length;

  return (
    <>
      <PageHeader
        eyebrow="Estoque & supply"
        title="Logística"
        description="ERP Linx, estoque por depósito, previsão de demanda e ruptura, expedição e alertas."
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="SKUs no catálogo"
              valueText={meta ? meta.rowCount.toLocaleString("pt-BR") : "—"}
              caption="snapshot Linx"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="A despachar (Woo)"
              valueText={toShip.toLocaleString("pt-BR")}
              caption="pagos aguardando expedição"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Pedidos (30d)"
              valueText={orders.length.toLocaleString("pt-BR")}
              caption="Woo + ML"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Alertas ativos"
              valueText={activeAlerts.toLocaleString("pt-BR")}
              caption="regras habilitadas"
              size="md"
            />
          </Block>
        </div>
      </Section>

      <Section
        title="Áreas"
        description="Módulos de logística e supply."
        className="pt-2"
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="block focus:outline-none"
            >
              <Block className="h-full transition hover:border-foreground/40">
                <h3 className="text-sm font-semibold tracking-tight">
                  {l.title}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{l.desc}</p>
              </Block>
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
