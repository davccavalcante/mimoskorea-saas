"use client";

import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

/**
 * Editorially curated prompt gallery — these are not hollow placeholders:
 * each one exists to demonstrate a specific HIM capability.
 *
 * Click -> fires CustomEvent("nhe:prompt"); the NHE dock listens for it,
 * opens the panel, and sends the prompt automatically.
 */

type Prompt = {
  domain: string;
  text: string;
  /** Tools HIM is likely to trigger */
  tools: string[];
};

const PROMPTS: Prompt[] = [
  {
    domain: "Vendas",
    text: "Como estão as vendas de hoje comparadas com a média da semana?",
    tools: ["sales_summary"],
  },
  {
    domain: "Marketing",
    text: "Qual campanha de Meta Ads tem melhor ROAS nos últimos 7 dias?",
    tools: ["marketing_campaign_performance"],
  },
  {
    domain: "Catálogo",
    text: "Quais produtos estão com estoque divergente entre Linx e Woo?",
    tools: ["catalog_summary"],
  },
  {
    domain: "Logística",
    text: "Tenho envios atrasados? Liste por transportadora.",
    tools: ["logistics_shipments_status"],
  },
  {
    domain: "Sistema",
    text: "Quais integrações estão pendentes de conexão?",
    tools: ["system_integrations_status"],
  },
  {
    domain: "Financeiro",
    text: "Resumo de a receber e a pagar para os próximos 7 dias.",
    tools: ["finance_summary"],
  },
];

export function PromptGallery() {
  function handleClick(prompt: string) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent<{ prompt: string }>("nhe:prompt", { detail: { prompt } }),
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {PROMPTS.map((p, i) => (
        <button
          key={p.text}
          type="button"
          onClick={() => handleClick(p.text)}
          className={cn(
            "mkd-enter group relative flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-4 text-left",
            "transition-all hover:border-foreground hover:shadow-sm",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
          style={{ animationDelay: `${i * 50}ms` }}
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {p.domain}
            </span>
            <ArrowUpRight
              className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
              aria-hidden
            />
          </div>

          <p className="text-sm font-medium leading-snug text-foreground text-balance">
            {p.text}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            {p.tools.map((t) => (
              <code
                key={t}
                className="num-tabular rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
              >
                {t}
              </code>
            ))}
          </div>
        </button>
      ))}
    </div>
  );
}
