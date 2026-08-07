"use client";

import { cn } from "@/lib/utils";

export interface SlashCommand {
  /** Displayed text (short label). */
  label: string;
  /** Full prompt sent to the NHE when selected. */
  prompt: string;
  /** Optional hint on the right (scope). */
  hint?: string;
}

export const DEFAULT_SLASH_COMMANDS: SlashCommand[] = [
  {
    label: "Vendas hoje",
    prompt: "Como estão as vendas hoje?",
    hint: "Vendas",
  },
  {
    label: "Pedidos pendentes",
    prompt: "Quantos pedidos estão pendentes de envio?",
    hint: "Logística",
  },
  {
    label: "Campanhas Meta",
    prompt: "Performance das campanhas no Meta Ads nos últimos 7 dias.",
    hint: "Marketing",
  },
  {
    label: "Estoque crítico",
    prompt: "Quais produtos estão em estoque crítico?",
    hint: "Catálogo",
  },
  {
    label: "Status integrações",
    prompt: "Quais integrações ainda não estão conectadas?",
    hint: "Sistema",
  },
  {
    label: "Financeiro hoje",
    prompt: "Qual o saldo a receber e a pagar hoje?",
    hint: "Financeiro",
  },
];

/**
 * Suggestion list shown above the composer when the input is empty or
 * starts with "/". Lets the user talk to the NHE without knowing what to ask.
 */
export function SlashSuggestions({
  query,
  onSelect,
  className,
}: {
  query: string;
  onSelect: (cmd: SlashCommand) => void;
  className?: string;
}) {
  const q = query.replace(/^\//, "").trim().toLowerCase();
  const filtered = q
    ? DEFAULT_SLASH_COMMANDS.filter(
        (c) =>
          c.label.toLowerCase().includes(q) ||
          c.prompt.toLowerCase().includes(q),
      )
    : DEFAULT_SLASH_COMMANDS;

  if (filtered.length === 0) return null;

  return (
    <ul
      aria-label="Sugestões"
      className={cn(
        "flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card",
        className,
      )}
    >
      {filtered.map((cmd) => (
        <li key={cmd.label}>
          <button
            type="button"
            onClick={() => onSelect(cmd)}
            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-muted focus:bg-muted focus:outline-none"
          >
            <span className="truncate text-foreground">{cmd.label}</span>
            {cmd.hint ? (
              <span className="shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground">
                {cmd.hint}
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
