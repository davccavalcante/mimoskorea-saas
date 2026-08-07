import { LinkBreak, Trophy, Warning } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { type CurvaGapResult, findCurvaAGaps } from "@/lib/analytics/curva-gap";

export const metadata: Metadata = { title: "Campeões invisíveis online" };

/**
 * Assortment insight: Linx A-curve x published on Woo.
 * Lists the turnover champions not yet for sale online.
 *
 * Honesty (#4): the cross-check is only reliable when the Woo SKUs and the
 * Linx codes share a key. When they do not (`mappable === false`), the page
 * declares the mapping gap instead of showing an artifact count.
 */
export default async function CurvaGapPage() {
  // Request-time dynamic: the cross-reference reads the catalog snapshot and
  // the store API. Without this the build would prerender the page by
  // executing that I/O, which does not exist on a clean CI runner.
  await connection();
  const result = await findCurvaAGaps();

  const badge = !result.woo_available ? (
    <Badge variant="outline" className="gap-1.5">
      <Warning className="size-3.5" aria-hidden /> Woo indisponível
    </Badge>
  ) : result.mappable ? (
    <Badge variant="secondary" className="channel-woo gap-1.5">
      <Trophy className="size-3.5" aria-hidden /> {result.invisible_count} de{" "}
      {result.total_curva_a} campeões
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1.5">
      <LinkBreak className="size-3.5" aria-hidden /> Cruzamento indisponível
    </Badge>
  );

  return (
    <>
      <PageHeader
        eyebrow="Análise › Sortimento"
        title="Campeões invisíveis online"
        description="Produtos curva A (alto giro no ERP/loja física) que ainda NÃO estão publicados na WooCommerce. Receita deixada na mesa: cruzamento do catálogo Linx com a vitrine online, sem integração nova."
        meta={badge}
      />

      {!result.woo_available ? (
        <Section className="pt-4">
          <IntegrationEmpty
            channels={["WooCommerce REST v3"]}
            message="Não foi possível cruzar com a vitrine Woo (API indisponível). Sem isso, o cruzamento não é confiável. Tente novamente quando a Woo responder."
            className="py-16"
          />
        </Section>
      ) : !result.mappable ? (
        <MappingGap result={result} />
      ) : (
        <>
          <Section className="pt-4">
            <div className="grid gap-3 md:grid-cols-3">
              <KpiBlock
                label="Curva A ativos"
                value={result.total_curva_a.toLocaleString("pt-BR")}
              />
              <KpiBlock
                label="Invisíveis online"
                value={result.invisible_count.toLocaleString("pt-BR")}
                emphasis
              />
              <KpiBlock
                label="% na mesa"
                value={`${result.invisible_pct.toFixed(1)}%`}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {result.visible_count.toLocaleString("pt-BR")} campeões já
              publicados. Priorize os{" "}
              {result.invisible_count.toLocaleString("pt-BR")} abaixo para
              cadastro/publicação online.
            </p>
          </Section>

          <Section
            title="Campeões a publicar"
            description="Ordenados por marca. Ação: cadastrar na Woo."
          >
            <Block padded={false} className="overflow-hidden">
              {result.rows.length === 0 ? (
                <IntegrationEmpty
                  channels={["Linx × WooCommerce"]}
                  message="Todos os campeões curva A já estão publicados online."
                  className="border-0 py-12"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2 font-medium">SKU</th>
                        <th className="px-4 py-2 font-medium">Produto</th>
                        <th className="px-4 py-2 font-medium">Marca</th>
                        <th className="px-4 py-2 font-medium">Setor</th>
                        <th className="px-4 py-2 font-medium text-center">
                          Curva
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.slice(0, 300).map((r) => (
                        <tr
                          key={r.cod_produto}
                          className="border-b border-border/50 transition hover:bg-muted/30"
                        >
                          <td className="px-4 py-2 font-mono text-xs">
                            <Link
                              href={`/products/${encodeURIComponent(r.cod_produto)}`}
                              className="hover:underline"
                            >
                              {r.cod_produto}
                            </Link>
                          </td>
                          <td className="max-w-[420px] truncate px-4 py-2">
                            {r.nome}
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {r.marca || "—"}
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {r.setor || "—"}
                          </td>
                          <td className="px-4 py-2 text-center">
                            <Badge variant="secondary" className="text-xs">
                              {r.curva}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {result.rows.length > 300 ? (
                    <p className="border-t border-border/50 p-3 text-xs text-muted-foreground">
                      +{(result.rows.length - 300).toLocaleString("pt-BR")}{" "}
                      campeões adicionais não exibidos.
                    </p>
                  ) : null}
                </div>
              )}
            </Block>
          </Section>
        </>
      )}
    </>
  );
}

/**
 * Honest state when the Woo SKUs do not match the Linx codes. No "invisible"
 * count is shown (it would be 100% by artifact); only real diagnostics of why
 * the cross-check cannot be done.
 */
function MappingGap({ result }: { result: CurvaGapResult }) {
  return (
    <>
      <Section className="pt-4">
        <div className="grid gap-3 md:grid-cols-3">
          <KpiBlock
            label="Curva A ativos (Linx)"
            value={result.total_curva_a.toLocaleString("pt-BR")}
          />
          <KpiBlock
            label="SKUs na vitrine (Woo)"
            value={result.woo_sku_count.toLocaleString("pt-BR")}
          />
          <KpiBlock
            label="SKUs que casaram"
            value={`${result.matched_sku_count.toLocaleString("pt-BR")} de ${result.woo_sku_count.toLocaleString("pt-BR")}`}
            emphasis
          />
        </div>
      </Section>

      <Section
        title="Cruzamento indisponível"
        description="Por que a contagem de campeões invisíveis não é exibida."
      >
        <Block className="space-y-3 text-sm leading-relaxed">
          <p className="flex items-center gap-2 font-medium">
            <LinkBreak className="size-4 text-muted-foreground" aria-hidden />
            As duas fontes não compartilham uma chave comum.
          </p>
          <p className="text-muted-foreground">
            O insight cruza a curva A do Linx (alto giro no ERP e na loja
            física) com os SKUs publicados na WooCommerce. Hoje os SKUs da
            vitrine Woo são slugs próprios da loja (por exemplo{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              CAF-CNT-LT-GEL-230
            </code>
            ) e os códigos do catálogo Linx são numéricos (por exemplo{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">4</code>,{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">5</code>,{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">7</code>).
            Nenhum dos {result.woo_sku_count.toLocaleString("pt-BR")} SKUs da
            Woo correspondeu a um código de produto do Linx (
            {result.matched_sku_count} de {result.woo_sku_count}).
          </p>
          <p className="text-muted-foreground">
            Sem essa correspondência, toda contagem de "invisíveis" seria 100%
            dos itens por artefato de join, não um número real. Pela política de
            dados reais deste painel, o número não é exibido enquanto o
            mapeamento não existir.
          </p>
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Ação necessária (AÇÃO-USUÁRIO)
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Para ativar o insight é preciso um mapa de SKU (Woo) para
              cod_produto (Linx), mantido pela operação, ou gravar o código Linx
              num campo/meta de cada produto na Woo. Assim que houver
              correspondência, os KPIs e a lista de campeões a publicar aparecem
              automaticamente. Runbook registrado com o administrador do painel.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Fontes vivas: Linx (snapshot{" "}
            {result.total_curva_a.toLocaleString("pt-BR")} curva A ativos) e
            WooCommerce ({result.woo_sku_count.toLocaleString("pt-BR")} SKUs).
            Ambas respondem; o que falta é a ponte entre elas.
          </p>
        </Block>
      </Section>
    </>
  );
}

function KpiBlock({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <Block>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-2xl${emphasis ? " text-destructive" : ""}`}
      >
        {value}
      </p>
    </Block>
  );
}
