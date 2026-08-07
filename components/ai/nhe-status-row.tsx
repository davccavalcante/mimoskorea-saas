"use client";

import type { NheStatus } from "@/lib/use-nhe-chat";
import { ScopeBadge } from "./scope-badge";

/**
 * Shows what the NHE is doing right now — without exposing "HIM" to the user.
 *
 * Intentional mapping:
 *  - thinking   → "Pensando..."
 *  - consulting → "Consultando <ScopeBadge>..."
 *  - streaming  → "Respondendo..."
 *  - idle       → null (renders nothing)
 */
export function NheStatusRow({ status }: { status: NheStatus }) {
  if (status.phase === "idle") return null;

  return (
    <div className="flex items-center gap-2 px-4 py-2 text-[11px] text-muted-foreground">
      <span
        aria-hidden
        className="mkd-live-dot inline-block h-1.5 w-1.5 rounded-full"
        style={{ background: "var(--live)" }}
      />
      {status.phase === "thinking" && <span>Pensando...</span>}
      {status.phase === "streaming" && <span>Respondendo...</span>}
      {status.phase === "consulting" && status.scope && (
        <>
          <span>Consultando</span>
          <ScopeBadge scope={status.scope} />
        </>
      )}
    </div>
  );
}
