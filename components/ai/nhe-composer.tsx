"use client";

import { ArrowUp, Stop } from "@phosphor-icons/react/dist/ssr";
import { type KeyboardEvent, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The NHE dock composer.
 *
 * - Textarea with auto-grow (up to ~5 lines).
 * - Enter sends; Shift+Enter breaks the line.
 * - The send button becomes "stop" while a turn is in flight.
 */
export function NheComposer({
  value,
  onChange,
  onSubmit,
  onCancel,
  busy,
  disabled,
  placeholder = "Pergunte ao NHE...",
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  busy: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow with the content, capped at ~5 lines (~120px).
  // biome-ignore lint/correctness/useExhaustiveDependencies: value is the intentional trigger; the effect measures the DOM after each keystroke
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!busy && value.trim()) onSubmit();
    }
  };

  return (
    <div
      className={cn(
        "flex items-end gap-2 rounded-xl border border-border bg-card p-2 transition-colors",
        "focus-within:border-foreground/40",
      )}
    >
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={1}
        disabled={disabled}
        className="flex-1 resize-none bg-transparent px-1 py-1 text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
      />
      {busy ? (
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={onCancel}
          aria-label="Parar resposta"
          className="h-8 w-8 shrink-0"
        >
          <Stop className="h-3.5 w-3.5" weight="fill" />
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          onClick={onSubmit}
          disabled={disabled || !value.trim()}
          aria-label="Enviar"
          className="h-8 w-8 shrink-0"
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
