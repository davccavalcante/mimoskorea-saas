import {
  ArrowSquareOut,
  ArrowsClockwise,
  CheckCircle,
  Plug,
  Storefront,
  Warning,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { ActionButton } from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type ShopeeOrderRow,
  type ShopeeProductRow,
  shopeeOrdersFileSchema,
  shopeeProductsFileSchema,
  shopeeSyncStateSchema,
} from "@/lib/state/types";
import { readYaml } from "@/lib/state/yaml";

import { refreshShopeeAction } from "./actions";

/** Shopee envs required by the client/OAuth (source of truth: lib/env.ts + oauth). */
const SHOPEE_ENVS = [
  "SHOPEE_PARTNER_ID",
  "SHOPEE_PARTNER_KEY",
  "SHOPEE_REGION",
  "SHOPEE_SHOP_ID",
] as const;

export const metadata: Metadata = { title: "Shopee · Vendas" };

/**
 * Shopee: sales + catalog overview.
 *
 * Reads the `data/state/shopee/{products,orders,sync-state}.yaml` snapshots
 * populated by the `app/api/cron/shopee-sync` cron (top of the hour) or by a
 * manual refresh via `<ActionButton action={refreshShopeeAction}>` on this
 * page.
 */
export default async function SalesShopeePage() {
  await connection();
  const [products, orders, state] = await Promise.all([
    readYaml("shopee/products.yaml", shopeeProductsFileSchema).catch(
      () => null,
    ),
    readYaml("shopee/orders.yaml", shopeeOrdersFileSchema).catch(() => null),
    readYaml("shopee/sync-state.yaml", shopeeSyncStateSchema).catch(() => null),
  ]);

  const isConnected = !!products && !!orders;
  const lastRunAt = state?.last_run_at;
  const lastError = state?.last_error;

  return (
    <>
      <PageHeader
        eyebrow="Canais › Vendas › Shopee"
        title="Shopee Brasil"
        description="Open Platform v2. Pedidos, anúncios e índice de atendimento."
        meta={
          isConnected ? (
            <Badge variant="secondary" className="channel-shopee gap-1.5">
              <Storefront className="size-3.5" aria-hidden />{" "}
              {orders.rows.length} pedidos / 15d
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5">
              <Warning className="size-3.5" aria-hidden /> Aguardando primeiro
              sync
            </Badge>
          )
        }
        actions={
          <ActionButton
            action={refreshShopeeAction}
            successMessage="Shopee sincronizada."
            pendingLabel="Sincronizando..."
            size="sm"
            variant="outline"
            className="gap-1.5"
          >
            <ArrowsClockwise className="size-4" aria-hidden />
            Sincronizar agora
          </ActionButton>
        }
      />

      {!isConnected ? (
        <ShopeeStatus
          lastRunAt={lastRunAt ?? null}
          lastError={lastError ?? null}
        />
      ) : (
        <>
          <Section className="pt-4">
            <div className="grid gap-3 md:grid-cols-3">
              <KpiBlock
                label="Itens no catálogo"
                value={products.rows.length.toLocaleString("pt-BR")}
              />
              <KpiBlock
                label="Pedidos (15d)"
                value={orders.rows.length.toLocaleString("pt-BR")}
              />
              <KpiBlock
                label="Receita (15d)"
                value={`R$ ${orders.rows
                  .reduce((s, o) => s + o.total_brl, 0)
                  .toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
              />
            </div>
            {lastRunAt ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Última sincronização:{" "}
                {new Date(lastRunAt).toLocaleString("pt-BR")}
                {lastError ? ` · último erro: ${lastError}` : ""}
              </p>
            ) : null}
          </Section>

          <Section
            title="Pedidos recentes"
            description="Últimos 50 pedidos da janela de 15 dias."
          >
            <Block padded={false} className="overflow-hidden">
              <OrdersTable rows={orders.rows.slice(0, 50)} />
            </Block>
          </Section>

          <Section
            title="Catálogo"
            description={`${products.rows.length} itens NORMAL.`}
          >
            <Block padded={false} className="overflow-hidden">
              <ProductsTable rows={products.rows.slice(0, 30)} />
            </Block>
          </Section>
        </>
      )}
    </>
  );
}

function ShopeeStatus({
  lastRunAt,
  lastError,
}: {
  lastRunAt: string | null;
  lastError: string | null;
}) {
  const envs = SHOPEE_ENVS.map((k) => ({
    key: k,
    present: Boolean(process.env[k]),
  }));
  const missing = envs.filter((e) => !e.present).length;
  const tokenExpired = Boolean(
    lastError && /refresh_token_expired|refresh 403/.test(lastError),
  );

  return (
    <>
      <Section
        title="Status da conexão"
        description={
          tokenExpired
            ? "O refresh_token da Shopee expirou. As credenciais do app estão presentes, mas é preciso refazer o OAuth para gerar um novo token."
            : 'Aguardando o primeiro sync bem-sucedido (cron horário ou "Sincronizar agora").'
        }
        className="pt-4"
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <Block>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">
              Credenciais do app (.env)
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
              {missing === 0
                ? "Credenciais do partner app presentes. O bloqueio é o token de acesso (refresh), não as credenciais."
                : `${missing} credencial(is) ausente(s) no .env.`}
            </p>
          </Block>

          <Block>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">
              Última sincronização
            </h3>
            <dl className="flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Token de acesso</dt>
                <dd>
                  <Badge
                    variant={tokenExpired ? "destructive" : "outline"}
                    className="text-[10px]"
                  >
                    {tokenExpired ? "refresh expirado" : "não validado"}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Última tentativa</dt>
                <dd className="font-mono">
                  {lastRunAt
                    ? new Date(lastRunAt).toLocaleString("pt-BR")
                    : "nunca"}
                </dd>
              </div>
              {lastError ? (
                <div className="mt-1 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-[11px] text-destructive">
                  {lastError}
                </div>
              ) : null}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/settings/integrations" className="gap-1.5">
                  <Plug className="size-3.5" aria-hidden /> Reconectar (OAuth)
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a
                  href="https://open.shopee.com/developer-guide"
                  target="_blank"
                  rel="noreferrer"
                  className="gap-1.5"
                >
                  <ArrowSquareOut className="size-3.5" aria-hidden /> Open
                  Platform
                </a>
              </Button>
            </div>
          </Block>
        </div>
      </Section>

      <Section title="Bloqueio atual" className="pt-2">
        <Block>
          <p className="text-sm text-muted-foreground">
            Re-autenticar a Shopee exige o fluxo OAuth completo, cujo login
            dispara um SMS de 2FA no celular do titular da conta (cliente MKD).
            Sem esse código, o novo token não é emitido. O runbook passo a passo
            (incl. a decisão de dono único do token quando o shop em produção
            divide o mesmo partner app) está registrado com o administrador do
            painel. O cron horário
            <code className="mx-1 font-mono text-xs">
              /api/cron/shopee-sync
            </code>{" "}
            é protegido por um circuit breaker persistido: ele pula a execução
            enquanto o circuito está aberto, para não martelar a Shopee com um
            token morto.
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            "Sincronizar agora" só terá efeito após a reconexão. O código do
            canal (catálogo, pedidos, escrow, push HMAC) já está pronto e passa
            a popular os snapshots automaticamente assim que o token for
            renovado.
          </p>
        </Block>
      </Section>
    </>
  );
}

function KpiBlock({ label, value }: { label: string; value: string }) {
  return (
    <Block>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-mono text-2xl">{value}</p>
    </Block>
  );
}

function OrdersTable({ rows }: { rows: ShopeeOrderRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Sem pedidos na janela.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Pedido</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Comprador</th>
            <th className="px-4 py-2 font-medium text-right">Itens</th>
            <th className="px-4 py-2 font-medium text-right">Total</th>
            <th className="px-4 py-2 font-medium">Tracking</th>
            <th className="px-4 py-2 font-medium">Criado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.order_sn} className="border-b border-border/50">
              <td className="px-4 py-2 font-mono text-xs">{o.order_sn}</td>
              <td className="px-4 py-2">
                <Badge variant="outline" className="text-xs">
                  {o.status}
                </Badge>
              </td>
              <td className="px-4 py-2 text-xs text-muted-foreground">
                {o.buyer || "—"}
              </td>
              <td className="px-4 py-2 text-right font-mono text-xs">
                {o.item_count}
              </td>
              <td className="px-4 py-2 text-right font-mono text-xs">
                {o.currency}{" "}
                {o.total_brl.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </td>
              <td className="px-4 py-2 font-mono text-[11px] text-muted-foreground">
                {o.tracking_no
                  ? `${o.carrier ?? ""} ${o.tracking_no}`.trim()
                  : "—"}
              </td>
              <td className="px-4 py-2 text-xs text-muted-foreground">
                {new Date(o.created_at).toLocaleString("pt-BR")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProductsTable({ rows }: { rows: ShopeeProductRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="p-6 text-sm text-muted-foreground">Sem itens NORMAL.</p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">Foto</th>
            <th className="px-4 py-2 font-medium">Item</th>
            <th className="px-4 py-2 font-medium">SKU</th>
            <th className="px-4 py-2 font-medium text-right">Preço</th>
            <th className="px-4 py-2 font-medium text-right">Estoque</th>
            <th className="px-4 py-2 font-medium">Link</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.item_id} className="border-b border-border/50">
              <td className="px-4 py-2">
                {p.image_url ? (
                  <Image
                    src={p.image_url}
                    alt={p.name}
                    width={40}
                    height={40}
                    unoptimized
                    className="size-10 rounded object-cover"
                  />
                ) : (
                  <div className="size-10 rounded bg-muted/50" aria-hidden />
                )}
              </td>
              <td className="px-4 py-2 max-w-md truncate" title={p.name}>
                {p.name}
              </td>
              <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                {p.sku || "—"}
              </td>
              <td className="px-4 py-2 text-right font-mono text-xs">
                R${" "}
                {p.price_brl.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </td>
              <td className="px-4 py-2 text-right font-mono text-xs">
                {p.stock}
              </td>
              <td className="px-4 py-2 text-xs">
                <a
                  href={p.deep_link}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  abrir
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
