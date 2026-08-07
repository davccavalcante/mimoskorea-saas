import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { LineChartView } from "@/components/charts";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { priceSnapshotFileSchema } from "@/lib/state/types";
import { readYaml } from "@/lib/state/yaml";

export const metadata: Metadata = { title: "Histórico de preço" };

interface Props {
  searchParams: Promise<{ sku?: string }>;
}

export default async function PriceHistoryPage({ searchParams }: Props) {
  await connection();
  const sp = await searchParams;
  const targetSku = (sp.sku ?? "").trim();

  const files = await listSnapshotFiles().catch(() => []);
  if (files.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Catálogo › Histórico"
          title="Histórico de preço"
          description="Snapshots diários por SKU (Woo + ML). Cron Vercel /api/cron/price-snapshot @ 07:00 UTC."
        />
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["data/state/price-history/{date}.yaml"]}
              message="Nenhum snapshot capturado ainda. Dispare a captura de preços ou aguarde a rotina diária."
              className="border-0 py-16"
            />
          </Block>
        </Section>
      </>
    );
  }

  // Loads the last 30 snapshots
  const recent = files.slice(-30);
  const loaded = await Promise.all(
    recent.map(async (date) => {
      const file = await readYaml(
        `price-history/${date}.yaml`,
        priceSnapshotFileSchema,
      ).catch(() => null);
      return file ? { date, file } : null;
    }),
  );
  const valid = loaded.filter(
    (
      x,
    ): x is {
      date: string;
      file: ReturnType<typeof priceSnapshotFileSchema.parse>;
    } => x !== null,
  );

  // Table: unique SKUs with the latest price per channel
  const allSkus = new Set<string>();
  for (const { file } of valid)
    for (const e of file.entries) allSkus.add(e.sku);

  // Specific SKU -> time series
  const series = targetSku
    ? valid.map(({ date, file }) => {
        const woo =
          file.entries.find(
            (e) => e.sku === targetSku && e.channel === "woocommerce",
          )?.price_brl ?? null;
        const ml =
          file.entries.find(
            (e) => e.sku === targetSku && e.channel === "mercadolivre",
          )?.price_brl ?? null;
        return { date: date.slice(5), woo, ml };
      })
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Catálogo › Histórico"
        title="Histórico de preço"
        description={`${valid.length} snapshots · ${allSkus.size} SKUs com histórico`}
        meta={<Badge variant="secondary">{valid.length} dias</Badge>}
      />

      {targetSku ? (
        <Section title={`SKU ${targetSku}`} className="pt-4">
          <Block>
            {series.some((s) => s.woo !== null || s.ml !== null) ? (
              <LineChartView
                data={series.map((s) => ({
                  date: s.date,
                  woo: s.woo ?? 0,
                  ml: s.ml ?? 0,
                }))}
                xKey="date"
                series={[
                  { key: "woo", label: "WooCommerce" },
                  { key: "ml", label: "Mercado Livre" },
                ]}
              />
            ) : (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Sem dados para SKU {targetSku}.
              </p>
            )}
          </Block>
        </Section>
      ) : (
        <Section
          title="Snapshots recentes"
          description="Clique num SKU para ver série temporal."
          className="pt-4"
        >
          <Block padded={false} className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">SKU</th>
                  <th className="px-4 py-2 font-medium">Canais</th>
                  <th className="px-4 py-2 font-medium">Snapshots</th>
                </tr>
              </thead>
              <tbody>
                {[...allSkus].slice(0, 50).map((sku) => {
                  const channels = new Set<string>();
                  let count = 0;
                  for (const { file } of valid) {
                    for (const e of file.entries) {
                      if (e.sku === sku) {
                        channels.add(e.channel);
                        count += 1;
                      }
                    }
                  }
                  return (
                    <tr key={sku} className="border-b border-border/50">
                      <td className="px-4 py-2 font-mono text-xs">
                        <Link
                          href={`/products/price-history?sku=${encodeURIComponent(sku)}`}
                          className="hover:underline"
                        >
                          {sku}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {[...channels].join(", ")}
                      </td>
                      <td className="px-4 py-2 text-right text-xs">{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {allSkus.size > 50 ? (
              <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
                +{allSkus.size - 50} SKUs adicionais. Use ?sku=... para ver
                série.
              </p>
            ) : null}
          </Block>
        </Section>
      )}
    </>
  );
}

async function listSnapshotFiles(): Promise<string[]> {
  // Vercel Blob: no easy listing without an extra call; in prod the ideal
  // is @vercel/blob `list()`. This MVP uses fs in dev.
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { list } = await import("@vercel/blob");
      const result = await list({ prefix: "state/price-history/" });
      return result.blobs
        .map((b) => b.pathname.split("/").pop()?.replace(".yaml", "") ?? "")
        .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))
        .sort();
    } catch {
      return [];
    }
  }
  const dir = join(process.cwd(), "data", "state", "price-history");
  try {
    const files = await readdir(dir);
    return files
      .filter((f) => f.endsWith(".yaml"))
      .map((f) => f.replace(".yaml", ""))
      .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))
      .sort();
  } catch {
    return [];
  }
}
