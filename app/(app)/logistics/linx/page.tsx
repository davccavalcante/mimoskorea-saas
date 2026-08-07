import {
  ArrowsClockwise,
  Database,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";
import { LivePulse } from "@/components/dashboard/live-pulse";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { ActionButton } from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import {
  loadProductsSnapshotMeta,
  loadProductTablesSnapshot,
  loadProductWarehousesSnapshot,
} from "@/lib/integrations/linx/snapshot";
import { readIntegrations } from "@/lib/state/cache";
import { refreshLinxAction } from "./actions";

export const metadata: Metadata = { title: "Linx Microvix · Logística" };

export default async function LogisticsLinxPage() {
  await connection();
  const [meta, tables, warehouses, integrations] = await Promise.all([
    loadProductsSnapshotMeta(),
    loadProductTablesSnapshot(),
    loadProductWarehousesSnapshot(),
    readIntegrations(),
  ]);
  const status = integrations?.linx ?? null;
  // All the notes of the active methods derive from the real snapshots on
  // disk (constitution #4: no frozen number on screen).
  const methods = METHODS.map((m) => {
    if (m.name === "LinxProdutos" && meta)
      return {
        ...m,
        note: `${meta.rowCount.toLocaleString("pt-BR")} linhas no snapshot`,
      };
    if (m.name === "LinxProdutosTabelas")
      return { ...m, note: `${tables.length} tabela(s)` };
    if (m.name === "LinxProdutosDepositos")
      return { ...m, note: `${warehouses.length} depósito(s)` };
    if (m.name === "B2CConsultaProdutosDepositos")
      return { ...m, note: `${warehouses.length} depósito(s) B2C` };
    return m;
  });

  return (
    <>
      <PageHeader
        eyebrow="Logística › Linx"
        title="Sincronização Linx Microvix"
        description="Catálogo do ERP é a fonte da verdade para todos os canais. Atualizações periódicas mantêm o snapshot do SaaS em paridade com o Linx."
        meta={
          status?.status === "connected" ? (
            <LivePulse
              active
              lastUpdated={formatRelative(status.last_synced_at)}
            />
          ) : status?.status === "error" ? (
            <Badge variant="destructive" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> Falha na última
              sincronização
            </Badge>
          ) : (
            <Badge variant="outline">
              Aguardando primeira sincronização ao vivo
            </Badge>
          )
        }
        actions={
          <ActionButton
            action={refreshLinxAction}
            size="sm"
            className="gap-1.5"
            successMessage="Snapshot Linx atualizado."
            pendingLabel="Atualizando..."
          >
            <ArrowsClockwise className="size-4" aria-hidden /> Atualizar agora
          </ActionButton>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Block>
            <div className="flex items-start gap-3">
              <Database
                className="mt-1 size-5 text-muted-foreground"
                aria-hidden
              />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Snapshot atual
                </p>
                <p className="mt-1 text-2xl font-semibold tracking-tight">
                  {meta ? meta.rowCount.toLocaleString("pt-BR") : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  produtos{" "}
                  {meta
                    ? `(${(meta.bytes / 1024 / 1024).toFixed(1)} MB NDJSON)`
                    : ""}
                </p>
              </div>
            </div>
          </Block>

          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Última sincronização
            </p>
            <p className="mt-1 text-lg font-medium">
              {status?.last_synced_at
                ? new Date(status.last_synced_at).toLocaleString("pt-BR")
                : "Nunca rodou ao vivo"}
            </p>
            <p className="text-xs text-muted-foreground">
              {status?.status === "connected"
                ? `${status.row_count?.toLocaleString("pt-BR") ?? "—"} linhas baixadas`
                : status?.last_error
                  ? `Erro: ${status.last_error}`
                  : "Snapshot inicial via npm run linx:bootstrap"}
            </p>
          </Block>

          <Block>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Agendamento
            </p>
            <p className="mt-1 text-lg font-medium">Diário + manual</p>
            <p className="text-xs text-muted-foreground">
              Cron <code className="font-mono">/api/cron/linx-refresh</code> às
              06:00 UTC (03:00 BRT) + refresh manual acima.
            </p>
          </Block>
        </div>
      </Section>

      <Section
        title="Métodos disponíveis"
        description="Cobertura atual da chave Lite contratada."
      >
        <Block>
          <ul className="grid gap-2 md:grid-cols-2">
            {methods.map((m) => (
              <li
                key={m.name}
                className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2 text-sm"
              >
                <span className="font-mono text-xs">{m.name}</span>
                <Badge
                  variant={m.active ? "secondary" : "outline"}
                  className="text-xs"
                >
                  {m.active ? m.note : "Aguardando upgrade"}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Métodos opcionais (Detalhes/Codebar/Opcionais) retornam 0 linhas na
            chave Lite atual. Liberação depende de solicitação ao integrador
            Linx.
          </p>
        </Block>
      </Section>
    </>
  );
}

// Notes of the ACTIVE methods are derived from the real snapshots in the
// page function (do not freeze counts here). An empty `note` on active ones
// is filled dynamically.
const METHODS = [
  { name: "LinxProdutos", active: true, note: "" },
  { name: "LinxProdutosTabelas", active: true, note: "" },
  { name: "LinxProdutosDepositos", active: true, note: "" },
  { name: "LinxProdutosDetalhes", active: false, note: "" },
  { name: "LinxProdutosCodebar", active: false, note: "" },
  { name: "LinxProdutosOpcionais", active: false, note: "" },
  { name: "B2CConsultaProdutos", active: false, note: "" },
  { name: "B2CConsultaProdutosDepositos", active: true, note: "" },
];

function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "aguardando";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `há ${hr} h`;
  const d = Math.floor(hr / 24);
  return `há ${d} d`;
}
