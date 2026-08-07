import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { withBasePath } from "@/lib/base-path";
import { loadProductsSnapshotMeta } from "@/lib/integrations/linx/snapshot";

export const metadata: Metadata = { title: "Exportar dados" };

export default async function SettingsExportPage() {
  await connection();
  const meta = await loadProductsSnapshotMeta();
  const linxNote = meta
    ? `${meta.rowCount.toLocaleString("pt-BR")} SKUs · ${(meta.bytes / 1024 / 1024).toFixed(1)} MB`
    : "snapshot ausente";

  const exports = [
    {
      label: "Catálogo Linx (NDJSON)",
      href: "/api/export?file=linx-products",
      note: linxNote,
    },
    {
      label: "Integrações status (JSON)",
      href: "/api/export?file=integrations",
      note: "last_synced_at + status por canal",
    },
    {
      label: "Lojas físicas (JSON)",
      href: "/api/export?file=physical-stores",
      note: "mês corrente, vendas por loja",
    },
    {
      label: "AI Audit (JSON)",
      href: "/api/export?file=ai-audit",
      note: "turnos NHE/HIM do dia (modelo, tokens, custo)",
    },
    {
      label: "Atividade do sistema (JSON)",
      href: "/api/export?file=activity",
      note: "feed de writes de estado + syncs + login",
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Configurações › Exportar"
        title="Dump de dados"
        description="Downloads diretos de snapshots e estados (data/state + data/snapshots). Útil para backup, debug e a futura migração para Supabase. Requer sessão autenticada."
      />
      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-2">
          {exports.map((e) => (
            <Block key={e.href}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{e.label}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.note}
                  </p>
                </div>
                <Button asChild size="sm" variant="ghost">
                  {/* Raw <a> resolved by the browser: needs the explicit basePath. */}
                  <a href={withBasePath(e.href)} download className="gap-1.5">
                    <DownloadSimple className="size-4" aria-hidden /> Baixar
                  </a>
                </Button>
              </div>
            </Block>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Os dumps contêm PII (auditoria, lojas) e metadados de integração.
          Trate os arquivos baixados como confidenciais (LGPD).
        </p>
      </Section>
    </>
  );
}
