"use client";

import type { VariantProps } from "class-variance-authority";
import { useFormStatus } from "react-dom";
import { Button, type buttonVariants } from "@/components/ui/button";

/**
 * A `type="submit"` button for `<form action={serverAction}>` when the
 * action takes FormData. Shows `pendingLabel` while the action runs.
 *
 * For success/error toast feedback, prefer `<ActionButton>` (it supports
 * only FormData-free actions — call inline with a closure).
 */
export interface SubmitButtonProps
  extends Omit<React.ComponentProps<"button">, "type">,
    VariantProps<typeof buttonVariants> {
  pendingLabel?: string;
  children: React.ReactNode;
}

export function SubmitButton({
  pendingLabel,
  children,
  disabled,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} type="submit" disabled={pending || disabled}>
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
