import {
  ArrowRight,
  MagicWand,
  ShieldCheck,
  Sparkle,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArchitectureDiagram } from "@/components/ai/architecture-diagram";
import { HimCapabilities } from "@/components/ai/him-capabilities";
import { LlmObservability } from "@/components/ai/llm-observability";
import { PromptGallery } from "@/components/ai/prompt-gallery";
import { Block, Section } from "@/components/layout/section";
import { getLlmHealth } from "@/lib/ai/llm/health";

export const metadata: Metadata = { title: "NHE · assistente" };

export default async function NheAssistantPage() {
  await connection();
  const health = await getLlmHealth();
  return (
    <>
      {/* ============================================================
          HERO TEATRAL — momento WOW
          Layout assimétrico 12 colunas: 5 cols editorial + 7 diagrama.
          ============================================================ */}
      <section className="relative border-b border-border bg-background">
        <div className="grid gap-8 px-6 py-10 md:grid-cols-12 md:gap-10 md:py-14">
          <div className="md:col-span-5 flex flex-col justify-center gap-5 mkd-enter">
            <div className="inline-flex items-center gap-2 self-start">
              <span
                aria-hidden
                className="mkd-live-dot size-1.5 rounded-full bg-live"
              />
              <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Inteligência MKD · em operação
              </span>
            </div>

            <h1 className="text-pretty text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
              <span className="text-muted-foreground">Você fala com</span>
              <br />
              <span className="text-foreground">NHE.</span>
              <span className="text-muted-foreground"> NHE pergunta a</span>
              <br />
              <span className="text-foreground">HIM.</span>
            </h1>

            <p className="max-w-md text-pretty text-base leading-relaxed text-muted-foreground">
              NHE é o canal único entre você e a inteligência do MKD. Tom
              direto, escopo verificável, nunca improvisa. HIM é o motor que lê
              o catálogo, vendas, ads, estoque e finanças, e fala apenas com
              NHE.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <kbd className="num-tabular rounded-md border border-border bg-surface-muted px-2 py-1 text-xs">
                Cmd/Ctrl + I
              </kbd>
              <span className="text-sm text-muted-foreground">
                abre o dock conversacional
              </span>
            </div>
          </div>

          <div
            className="md:col-span-7 mkd-enter"
            style={{ animationDelay: "120ms" }}
          >
            <ArchitectureDiagram />

            {/* Legenda do diagrama */}
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <span aria-hidden className="block h-px w-6 bg-live" />
                Canal usuário ↔ NHE
              </span>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden className="block h-px w-6 bg-highlight" />
                Consulta interna NHE ↔ HIM ↔ ferramentas
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          PACTO — três princípios em linha
          ============================================================ */}
      <Section>
        <div className="grid gap-3 md:grid-cols-3">
          <Block className="flex flex-col gap-2.5">
            <Sparkle className="size-4 text-foreground" aria-hidden />
            <h3 className="text-sm font-semibold tracking-tight">Tom direto</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Português objetivo, sem floreio. Se algo é incerto, NHE diz que é
              incerto. Se uma fonte não respondeu, NHE diz exatamente qual.
            </p>
          </Block>
          <Block className="flex flex-col gap-2.5">
            <ShieldCheck className="size-4 text-foreground" aria-hidden />
            <h3 className="text-sm font-semibold tracking-tight">
              Escopo verificável
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Toda resposta cita as ferramentas que o HIM consultou. Nada sai do
              perímetro da sua operação: outras contas são invisíveis.
            </p>
          </Block>
          <Block className="flex flex-col gap-2.5">
            <MagicWand className="size-4 text-foreground" aria-hidden />
            <h3 className="text-sm font-semibold tracking-tight">
              Sem ações cegas
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              NHE não executa mudanças sem confirmação explícita. Sugere,
              prepara, e espera você dizer sim.
            </p>
          </Block>
        </div>
      </Section>

      {/* ============================================================
          CAPACIDADES — catálogo de ferramentas do HIM
          ============================================================ */}
      <Section
        title="Capacidades do HIM"
        description="O que o motor consegue ler hoje, agrupado por domínio. Status reflete o estado real das integrações."
      >
        <HimCapabilities />
      </Section>

      {/* ============================================================
          PROMPTS SUGERIDOS — galeria clicável
          ============================================================ */}
      <Section
        title="Comece por aqui"
        description="Prompts curados que demonstram cada capacidade. Clique para enviar ao NHE."
      >
        <PromptGallery />
      </Section>

      {/* ============================================================
          OBSERVABILIDADE — estado real da camada de IA
          Provedores/chaves (keymesh), failover (modelchain), uso do dia
          (auditoria), conversas persistidas. Dados 100% reais.
          ============================================================ */}
      <Section
        title="Observabilidade da IA"
        description="Estado vivo dos provedores, da cadeia de failover e do uso do dia. Cada número rastreia a auditoria em disco ou aos roteadores em memória."
      >
        <LlmObservability health={health} />
      </Section>

      {/* ============================================================
          HISTÓRICO — ponte para as conversas auditáveis
          ============================================================ */}
      <Section title="Histórico">
        <Block
          tone="muted"
          className="flex flex-col items-start gap-3 py-8 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">
              {health.conversations > 0
                ? `${health.conversations} conversa(s) registrada(s)`
                : "Ainda não há conversas registradas"}
            </p>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Cada conversa com o NHE fica auditável: as ferramentas que o HIM
              acionou, o tempo de resposta e a fonte de cada número citado.
            </p>
          </div>
          <Link
            href="/analytics/nhe/conversations"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium transition hover:bg-muted"
          >
            Ver conversas
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </Block>
      </Section>
    </>
  );
}
