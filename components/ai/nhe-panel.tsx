"use client";

import { Eraser, X } from "@phosphor-icons/react/dist/ssr";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useNheChat } from "@/lib/use-nhe-chat";
import { cn } from "@/lib/utils";
import { NheComposer } from "./nhe-composer";
import { NheMessage } from "./nhe-message";
import { NheStatusRow } from "./nhe-status-row";
import { type SlashCommand, SlashSuggestions } from "./slash-suggestions";

/**
 * The NHE conversational panel.
 *
 * Layers:
 *  - Header (NHE + live + route + close)
 *  - Status row (shows "Consultando..." without revealing HIM to the user)
 *  - Empty state or message history
 *  - Suggestions (slash) when the input is empty or starts with "/"
 *  - Composer
 */
export interface NhePanelProps {
  onClose: () => void;
  /** Prompt sent automatically as soon as the panel mounts. */
  initialPrompt?: string | null;
  /** Callback for the parent to clear initialPrompt once consumed. */
  onPromptConsumed?: () => void;
}

export function NhePanel({
  onClose,
  initialPrompt,
  onPromptConsumed,
}: NhePanelProps) {
  const pathname = usePathname();
  const { messages, status, error, send, cancel, reset } = useNheChat({
    pageContext: pathname ?? undefined,
  });
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const consumedRef = useRef<string | null>(null);

  // Scrolls to the end as messages arrive.
  // biome-ignore lint/correctness/useExhaustiveDependencies: messages/status.phase are intentional triggers; the effect reads live DOM, not these values
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, status.phase]);

  // Consumes initialPrompt on mount (or when it changes).
  useEffect(() => {
    if (!initialPrompt) return;
    if (consumedRef.current === initialPrompt) return;
    consumedRef.current = initialPrompt;
    void send(initialPrompt);
    onPromptConsumed?.();
  }, [initialPrompt, send, onPromptConsumed]);

  const busy = status.phase !== "idle";
  const showSuggestions = !busy && (draft === "" || draft.startsWith("/"));

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m?.role === "assistant") return m.id;
    }
    return null;
  }, [messages]);

  const handleSubmit = () => {
    const value = draft;
    setDraft("");
    void send(value);
  };

  const handleSelectCommand = (cmd: SlashCommand) => {
    setDraft("");
    void send(cmd.prompt);
  };

  return (
    <div
      role="dialog"
      aria-label="NHE"
      className={cn(
        "mkd-enter flex h-[560px] w-[380px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl",
        "sm:w-[400px]",
      )}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className="mkd-live-dot inline-block h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: "var(--live)" }}
          />
          <h2 className="text-[13px] font-semibold tracking-tight text-foreground">
            NHE
          </h2>
          {pathname && (
            <span className="truncate text-[11px] text-muted-foreground">
              {pathname}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={reset}
              aria-label="Limpar conversa"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
            >
              <Eraser className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={onClose}
            aria-label="Fechar"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <NheStatusRow status={status} />

      {/* Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center gap-3 py-6">
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-foreground">
                Como posso ajudar?
              </p>
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                Pergunte sobre vendas, catálogo, campanhas, financeiro ou
                operações. Eu consulto o sistema antes de responder.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 py-3">
            {messages.map((m) => (
              <NheMessage
                key={m.id}
                message={m}
                pending={
                  busy &&
                  m.role === "assistant" &&
                  m.id === lastAssistantId &&
                  m.content === ""
                }
              />
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-2 rounded-md border border-border bg-muted px-3 py-2 text-[12px] text-muted-foreground"
          >
            {error}
          </div>
        )}
      </div>

      {/* Suggestions + Composer */}
      <div className="border-t border-border bg-card p-3">
        {showSuggestions && (
          <div className="mb-2">
            <SlashSuggestions query={draft} onSelect={handleSelectCommand} />
          </div>
        )}
        <NheComposer
          value={draft}
          onChange={setDraft}
          onSubmit={handleSubmit}
          onCancel={cancel}
          busy={busy}
        />
      </div>
    </div>
  );
}
