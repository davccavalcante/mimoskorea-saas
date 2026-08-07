"use client";

import type { VariantProps } from "class-variance-authority";
import { type ReactNode, useTransition } from "react";
import { toast } from "sonner";
import { Button, type buttonVariants } from "@/components/ui/button";

/**
 * Button that fires a Server Action + gives toast feedback (sonner).
 *
 * Usage:
 *   <ActionButton action={refreshLinxAction} pendingLabel="Atualizando...">
 *     Atualizar agora
 *   </ActionButton>
 *
 * Error capture: the action throws → toast.error with the message.
 * Success: toast.success with `successMessage`.
 */
export interface ActionButtonProps
  extends Omit<React.ComponentProps<"button">, "onClick">,
    VariantProps<typeof buttonVariants> {
  action: () => Promise<unknown>;
  successMessage?: string;
  pendingLabel?: string;
  children: ReactNode;
}

export function ActionButton({
  action,
  successMessage = "Operação concluída.",
  pendingLabel,
  children,
  ...props
}: ActionButtonProps) {
  const [pending, start] = useTransition();
  return (
    <Button
      {...props}
      type="button"
      disabled={pending || props.disabled}
      onClick={() =>
        start(async () => {
          try {
            await action();
            toast.success(successMessage);
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : "Erro desconhecido.",
            );
          }
        })
      }
    >
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
