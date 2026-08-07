"use client";

import type { VariantProps } from "class-variance-authority";
import { useState } from "react";
import { toast } from "sonner";
import { Button, type buttonVariants } from "@/components/ui/button";

/**
 * Copies a value to the clipboard with feedback (sonner + a temporary
 * "Copiado" label). Client-only (uses `navigator.clipboard`).
 */
export interface CopyButtonProps
  extends Omit<React.ComponentProps<"button">, "onClick" | "children">,
    VariantProps<typeof buttonVariants> {
  value: string;
  idleLabel?: string;
  copiedLabel?: string;
}

export function CopyButton({
  value,
  idleLabel = "Copiar",
  copiedLabel = "Copiado",
  variant = "outline",
  size = "sm",
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      {...props}
      type="button"
      variant={variant}
      size={size}
      aria-label={`Copiar ${value}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          toast.success("Copiado para a área de transferência.");
          setTimeout(() => setCopied(false), 1500);
        } catch {
          toast.error("Não foi possível copiar.");
        }
      }}
    >
      {copied ? copiedLabel : idleLabel}
    </Button>
  );
}
