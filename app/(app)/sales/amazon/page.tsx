import {
  ArrowSquareOut,
  CheckCircle,
  Plug,
  Storefront,
  Warning,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listOrders } from "@/lib/integrations/amazon-spapi/client";
import { readIntegrations } from "@/lib/state/cache";

export const metadata: Metadata = { title: "Amazon · Vendas" };

/** LWA envs required by the SP-API client (source of truth: lib/env.ts + client). */
const AMAZON_ENVS = [
  "AMAZON_SPAPI_CLIENT_ID",
  "AMAZON_SPAPI_CLIENT_SECRET",
  "AMAZON_SPAPI_REFRESH_TOKEN",
] as const;

/** Honest message per failure kind (missing credential, LWA, SP-API role). */
function amazonFailureKind(error: string): string {
  if (error.includes("é obrigatória nesta fase")) {
    return "Credenciais LWA ausentes: configure as três variáveis abaixo no .env (geradas ao registrar o app SP-API próprio no Seller Central).";
  }
  if (/LWA \d+/.test(error)) {
    return "Falha na autenticação Login With Amazon (LWA): client id/secret ou refresh token inválidos.";
  }
  if (
    error.includes("Unauthorized") ||
    error.includes("Access to requested resource is denied") ||
    error.includes("403")
  ) {
    return "App SP-API autenticado, mas sem o role necessário para este recurso (aprovação de roles no registro do app).";
  }
  return "Amazon SP-API indisponível.";
}

export default async function SalesAmazonPage() {
  await connection();
  const [ordersResult, integrations] = await Promise.all([
    listOrders({ limit: 50 })
      .then((orders) => ({ ok: true as const, orders }))
      .catch((err) => ({
        ok: false as const,
        error: err instanceof Error ? err.message : "erro",
      })),
    readIntegrations(),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Canais › Vendas › Amazon"
        title="Amazon Brasil"
        description="Selling Partner API. Buy Box, pedidos e estoque MFN/FBA."
        meta={
          ordersResult.ok ? (
            <Badge variant="secondary" className="channel-amazon gap-1.5">
              <Storefront className="size-3.5" aria-hidden />{" "}
              {ordersResult.orders.length} pedidos / 30d
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> Aguardando integração
            </Badge>
          )
        }
      />

      {ordersResult.ok ? (
        <Section className="pt-4">
          <Block padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Pedido</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Data</th>
                    <th className="px-4 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {ordersResult.orders.slice(0, 50).map((o) => (
                    <tr
                      key={o.AmazonOrderId}
                      className="border-b border-border/50"
                    >
                      <td className="px-4 py-2 font-mono text-xs">
                        {o.AmazonOrderId}
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant="outline" className="text-xs">
                          {o.OrderStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {new Date(o.PurchaseDate).toLocaleString("pt-BR")}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs">
                        {o.OrderTotal
                          ? `${o.OrderTotal.CurrencyCode} ${Number(o.OrderTotal.Amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Block>
        </Section>
      ) : (
        <AmazonReadiness
          error={ordersResult.error}
          persisted={integrations?.amazon ?? null}
        />
      )}
    </>
  );
}

function AmazonReadiness({
  error,
  persisted,
}: {
  error: string;
  persisted: {
    status: string;
    last_synced_at: string | null;
    last_error: string | null;
  } | null;
}) {
  const envs = AMAZON_ENVS.map((k) => ({
    key: k,
    present: Boolean(process.env[k]),
  }));
  const missing = envs.filter((e) => !e.present).length;
  const allPresent = missing === 0;

  return (
    <>
      <Section
        title="Prontidão de conexão"
        description={amazonFailureKind(error)}
        className="pt-4"
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <Block>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">
              Credenciais LWA (.env)
            </h3>
            <ul className="flex flex-col gap-2">
              {envs.map((e) => (
                <li key={e.key} className="flex items-center gap-2 text-xs">
                  {e.present ? (
                    <CheckCircle
                      className="size-4 shrink-0 text-success"
                      aria-hidden
                    />
                  ) : (
                    <XCircle
                      className="size-4 shrink-0 text-destructive"
                      aria-hidden
                    />
                  )}
                  <span className="font-mono">{e.key}</span>
                  <Badge
                    variant={e.present ? "secondary" : "outline"}
                    className="ml-auto text-[10px]"
                  >
                    {e.present ? "configurado" : "ausente"}
                  </Badge>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-muted-foreground">
              {allPresent
                ? 'Todas as credenciais presentes. Rode "Testar conexão" para validar o app SP-API e os roles.'
                : `${missing} credencial(is) ausente(s). Gere as três no Seller Central (Apps & Services -> Develop Apps) após registrar o app SP-API próprio.`}
            </p>
          </Block>

          <Block>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">
              Status persistido
            </h3>
            <dl className="flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Canal</dt>
                <dd>
                  <Badge
                    variant={
                      persisted?.status === "connected"
                        ? "secondary"
                        : persisted?.status === "error"
                          ? "destructive"
                          : "outline"
                    }
                    className="text-[10px]"
                  >
                    {persisted?.status ??
                      (allPresent
                        ? "pronto para testar"
                        : "aguardando credenciais")}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Última verificação</dt>
                <dd className="font-mono">
                  {persisted?.last_synced_at
                    ? new Date(persisted.last_synced_at).toLocaleString("pt-BR")
                    : "nunca"}
                </dd>
              </div>
              {persisted?.last_error ? (
                <div className="mt-1 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-[11px] text-destructive">
                  {persisted.last_error}
                </div>
              ) : null}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/settings/integrations" className="gap-1.5">
                  <Plug className="size-3.5" aria-hidden /> Testar conexão
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a
                  href="https://developer-docs.amazon.com/sp-api/"
                  target="_blank"
                  rel="noreferrer"
                  className="gap-1.5"
                >
                  <ArrowSquareOut className="size-3.5" aria-hidden /> Docs
                  SP-API
                </a>
              </Button>
            </div>
          </Block>
        </div>
      </Section>

      <Section title="Bloqueio atual" className="pt-2">
        <Block>
          <p className="text-sm text-muted-foreground">
            O registro de desenvolvedor SP-API não é auto-serviço nesta conta de
            vendedor: depende da saúde da conta (account health). Enquanto
            houver pendências de envio, a Amazon não libera o registro do app
            próprio. O runbook completo e o passo a passo de recuperação estão
            registrados com o administrador do painel. O código do canal (LWA +
            `getMarketplaceParticipations` + `listOrders`) já está pronto e
            passa a exibir pedidos automaticamente assim que as credenciais e os
            roles forem liberados.
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Detalhe técnico da última tentativa: {error}
          </p>
        </Block>
      </Section>
    </>
  );
}
