"use client";

import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActivityEntry } from "@/lib/state/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;

/** Readable (pt-BR) labels per event kind. */
const KIND_LABEL: Record<ActivityEntry["kind"], string> = {
  "integration.refresh": "Sync de integração",
  "integration.error": "Erro de integração",
  "state.write": "Escrita de estado",
  "auth.login": "Login",
  "auth.logout": "Logout",
  "task.create": "Tarefa criada",
  "task.update": "Tarefa atualizada",
  "finance.entry": "Lançamento financeiro",
  "system.note": "Nota do sistema",
};

/**
 * Activity feed with search (kind/actor/target/detail), kind filter (chips
 * derived from the kinds actually present, with real counts) and client-side
 * pagination. Keeps the timeline style. Integration errors get highlighted
 * (destructive badge) for quick scanning.
 */
export function ActivityFeed({ rows }: { rows: ActivityEntry[] }) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"all" | ActivityEntry["kind"]>("all");
  const [page, setPage] = useState(0);

  // Kinds present with real counts, ordered by frequency (for the chips).
  const kinds = useMemo(() => {
    const m = new Map<ActivityEntry["kind"], number>();
    for (const r of rows) m.set(r.kind, (m.get(r.kind) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (kind !== "all" && r.kind !== kind) return false;
      if (!q) return true;
      return [r.kind, r.actor, r.target, r.detail].some((f) =>
        (f ?? "").toLowerCase().includes(q),
      );
    });
  }, [rows, search, kind]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(
    clampedPage * PAGE_SIZE,
    clampedPage * PAGE_SIZE + PAGE_SIZE,
  );

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 p-4">
        <Input
          type="search"
          placeholder="Buscar por tipo, ator, alvo ou detalhe..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          className="max-w-sm"
        />
        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={kind === "all"}
            onClick={() => {
              setKind("all");
              setPage(0);
            }}
          >
            Todos ({rows.length})
          </FilterChip>
          {kinds.map(([k, count]) => (
            <FilterChip
              key={k}
              active={kind === k}
              onClick={() => {
                setKind(k);
                setPage(0);
              }}
            >
              {KIND_LABEL[k]} ({count})
            </FilterChip>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="border-t border-border/50 px-4 py-12 text-center text-sm text-muted-foreground">
          Nenhum evento corresponde ao filtro.
        </p>
      ) : (
        <ul className="divide-y divide-border/50 border-t border-border/50">
          {visible.map((e) => {
            const isError = e.kind === "integration.error";
            return (
              <li
                key={e.id}
                className="flex items-start gap-3 px-4 py-3 text-sm"
              >
                <span
                  className={cn(
                    "mt-1.5 h-1.5 w-1.5 rounded-full",
                    !isError && "mkd-live-dot",
                  )}
                  style={{
                    background: isError ? "var(--destructive)" : "var(--live)",
                  }}
                  aria-hidden
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={isError ? "destructive" : "outline"}
                      className="font-mono text-[10px]"
                    >
                      {e.kind}
                    </Badge>
                    {e.actor ? (
                      <span className="text-xs text-muted-foreground">
                        por {e.actor}
                      </span>
                    ) : null}
                  </div>
                  {e.detail ? (
                    <p className="mt-0.5 text-sm">{e.detail}</p>
                  ) : null}
                  {e.target ? (
                    <p className="text-xs text-muted-foreground">
                      &rarr; {e.target}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {new Date(e.ts).toLocaleString("pt-BR")}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center justify-between border-t border-border/50 px-4 py-3 text-xs text-muted-foreground">
        <span>
          {visible.length} de {filtered.length} eventos
          {filtered.length !== rows.length ? ` (de ${rows.length})` : ""}{" "}
          &middot; página {clampedPage + 1} de {pageCount}
        </span>
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPage(clampedPage - 1)}
            disabled={clampedPage <= 0}
          >
            &larr; Anterior
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPage(clampedPage + 1)}
            disabled={clampedPage >= pageCount - 1}
          >
            Próxima &rarr;
          </Button>
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs transition",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
