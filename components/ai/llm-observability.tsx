import { Block } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import type { LlmHealth } from "@/lib/ai/llm/health";

const CIRCUIT_LABEL: Record<string, string> = {
  closed: "fechado (saudável)",
  "half-open": "meio-aberto (testando)",
  open: "aberto (em cooldown)",
};

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/40 py-1.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="num-tabular text-sm font-medium">{value}</span>
    </div>
  );
}

/**
 * AI layer observability: 100% real data.
 *
 * Providers and key pools (@takk/keymesh), the failover chain
 * (@takk/modelchain), the day's usage (on-disk audit), and persisted conversations.
 * No invented numbers: in-memory pools appear only after the first turn;
 * before that, it shows the configuration read from the environment.
 */
export function LlmObservability({ health }: { health: LlmHealth }) {
  const { gemini, xai, router, usage } = health;
  const nf = new Intl.NumberFormat("pt-BR");
  const cost = `US$ ${usage.costUsd.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })}`;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {/* Providers + key pools */}
      <Block className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold tracking-tight">
            Provedores e chaves
          </h3>
          <Badge variant="secondary" className="text-[10px]">
            keymesh
          </Badge>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">Google Gemini</span>
            <Badge
              variant={gemini.keyCount > 0 ? "default" : "outline"}
              className="text-[10px]"
            >
              {gemini.keyCount} {gemini.keyCount === 1 ? "chave" : "chaves"}
            </Badge>
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            {gemini.model}
          </p>
          {gemini.pool ? (
            <div className="rounded-md border border-border/60 bg-surface-muted/50 p-2 text-xs text-muted-foreground">
              Pool ativo: {gemini.pool.keys.length} chave(s),{" "}
              {
                gemini.pool.keys.filter((k) => k.circuitState === "closed")
                  .length
              }{" "}
              saudável(is) · {gemini.pool.totalRequests} req ·{" "}
              {gemini.pool.totalFailures} falhas
            </div>
          ) : (
            <p className="text-xs text-muted-foreground/70">
              Pool ocioso: inicializa no primeiro turno do NHE.
            </p>
          )}
        </div>
        <div className="mt-1 flex flex-col gap-2 border-t border-border/40 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">xAI Grok</span>
            <Badge
              variant={xai.enabled ? "default" : "outline"}
              className="text-[10px]"
            >
              {xai.enabled
                ? `${xai.keyCount} ${xai.keyCount === 1 ? "chave" : "chaves"}`
                : "não configurado"}
            </Badge>
          </div>
          <p className="font-mono text-xs text-muted-foreground">{xai.model}</p>
          <p className="text-xs text-muted-foreground/70">
            Failover conversacional do NHE.
          </p>
        </div>
      </Block>

      {/* Cadeia de failover (modelchain) */}
      <Block className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold tracking-tight">
            Cadeia de failover
          </h3>
          <Badge variant="secondary" className="text-[10px]">
            modelchain
          </Badge>
        </div>
        {router && router.models.length > 0 ? (
          <>
            <p className="text-xs text-muted-foreground">
              Estratégia <span className="font-medium">{router.strategy}</span>{" "}
              · {router.totalRequests} req · {router.totalFailures} falhas
            </p>
            <ol className="flex flex-col gap-2">
              {router.models.map((m, i) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-surface-muted/50 p-2"
                >
                  <span className="flex items-center gap-2 text-xs">
                    <span className="num-tabular text-muted-foreground">
                      {i + 1}.
                    </span>
                    <span className="font-mono">{m.id}</span>
                    <span className="text-muted-foreground/70">
                      ({m.providerName})
                    </span>
                  </span>
                  <Badge
                    variant={
                      m.circuitState === "closed" ? "secondary" : "destructive"
                    }
                    className="text-[10px]"
                  >
                    {CIRCUIT_LABEL[m.circuitState] ?? m.circuitState}
                  </Badge>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="text-xs text-muted-foreground/70">
            Nenhum provedor de failover configurado.
          </p>
        )}
      </Block>

      {/* Usage of the day */}
      <Block className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold tracking-tight">
            Uso hoje ({usage.date})
          </h3>
          <Badge variant="secondary" className="text-[10px]">
            treasury
          </Badge>
        </div>
        <StatRow
          label="Turnos"
          value={`${nf.format(usage.turns)} (NHE ${usage.nheTurns} · HIM ${usage.himTurns})`}
        />
        <StatRow
          label="Sucesso / erro"
          value={`${usage.okTurns} / ${usage.errorTurns}`}
        />
        <StatRow
          label="Tokens (in / out)"
          value={`${nf.format(usage.tokensIn)} / ${nf.format(usage.tokensOut)}`}
        />
        <StatRow label="Custo real" value={cost} />
        <StatRow
          label="Latência média"
          value={`${nf.format(usage.avgLatencyMs)} ms`}
        />
      </Block>

      {/* Ferramentas + conversas */}
      <Block className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold tracking-tight">
          Ferramentas HIM acionadas hoje
        </h3>
        {usage.topTools.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {usage.topTools.map((t) => (
              <Badge
                key={t.tool}
                variant="outline"
                className="font-mono text-[10px]"
              >
                {t.tool} · {t.count}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground/70">
            Nenhuma ferramenta acionada hoje ainda.
          </p>
        )}
        <div className="mt-auto border-t border-border/40 pt-3">
          <StatRow
            label="Conversas persistidas"
            value={nf.format(health.conversations)}
          />
        </div>
      </Block>
    </div>
  );
}
