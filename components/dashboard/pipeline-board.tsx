import { ArrowsDownUp } from "@phosphor-icons/react/dist/ssr";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { cn } from "@/lib/utils";

export type PipelineColumn = {
  id: string;
  label: string;
  /** When absent, shown as "—". We do not invent counts. */
  count?: number;
  /** Marks the column as "live": receiving events in real time. */
  isLive?: boolean;
  /** Real order cards. When empty, we show the empty state. */
  items?: PipelineCard[];
  /**
   * Honest empty state when the column comes from real data (channels
   * already connected). Without it, the default empty suggests connecting channels.
   */
  emptyMessage?: string | undefined;
};

export type PipelineCard = {
  id: string;
  title: string;
  description?: string;
  channel?: "wordpress" | "amazon" | "mercadolivre" | "shopee" | "linx";
  dueLabel?: string;
  comments?: number;
  attachments?: number;
  highlighted?: boolean;
};

export type PipelineBoardProps = {
  columns?: PipelineColumn[] | undefined;
  className?: string;
};

const DEFAULT_COLUMNS: PipelineColumn[] = [
  { id: "paid", label: "Pago" },
  { id: "picking", label: "Em separação" },
  { id: "shipped", label: "Enviado" },
  { id: "delivered", label: "Entregue" },
];

/**
 * Layer: block — the order pipeline (kanban) board by status.
 * Wireframe adaptation for the MKD domain: orders per stage.
 */
export function PipelineBoard({
  columns = DEFAULT_COLUMNS,
  className,
}: PipelineBoardProps) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-4", className)}>
      {columns.map((col, idx) => (
        <div
          key={col.id}
          className="mkd-enter"
          style={{ animationDelay: `${idx * 80}ms` }}
        >
          <PipelineColumnView column={col} />
        </div>
      ))}
    </div>
  );
}

function PipelineColumnView({ column }: { column: PipelineColumn }) {
  const items = column.items ?? [];
  return (
    <div className="flex min-h-[260px] flex-col gap-3">
      <header className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          {column.isLive ? (
            <span
              aria-hidden
              className="mkd-live-dot inline-block size-2 rounded-full bg-live"
            />
          ) : null}
          {column.label}
        </h3>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs num-tabular",
            column.isLive
              ? "border-foreground/20 bg-foreground text-background"
              : "border-border text-muted-foreground",
          )}
        >
          {column.count ?? "—"}
          <ArrowsDownUp className="size-3" aria-hidden />
        </span>
      </header>

      <div className="flex flex-col gap-3">
        {items.length === 0 ? (
          <IntegrationEmpty
            channels={
              column.emptyMessage
                ? undefined
                : ["WooCommerce", "Amazon", "Mercado Livre", "Shopee"]
            }
            message={column.emptyMessage ?? "Sem pedidos neste estágio"}
            size="sm"
          />
        ) : (
          items.map((item) => <OrderCard key={item.id} card={item} />)
        )}
      </div>
    </div>
  );
}

function OrderCard({ card }: { card: PipelineCard }) {
  return (
    <article
      className={cn(
        "group relative flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground",
        "transition-colors hover:border-foreground/40",
        card.highlighted &&
          "border-transparent bg-surface-inverted text-surface-inverted-foreground hover:border-transparent",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-semibold leading-tight">{card.title}</h4>
      </header>

      {card.description ? (
        <p
          className={cn(
            "text-xs leading-relaxed",
            card.highlighted ? "text-white/70" : "text-muted-foreground",
          )}
        >
          {card.description}
        </p>
      ) : null}

      <footer className="flex items-center justify-between text-[11px]">
        {card.dueLabel ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-0.5",
              card.highlighted
                ? "border-white/20 text-white/80"
                : "border-border text-muted-foreground",
            )}
          >
            {card.dueLabel}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        <div
          className={cn(
            "flex items-center gap-3 num-tabular",
            card.highlighted ? "text-white/70" : "text-muted-foreground",
          )}
        >
          {typeof card.comments === "number" ? (
            <span>{card.comments} coment.</span>
          ) : null}
          {typeof card.attachments === "number" ? (
            <span>{card.attachments} anexos</span>
          ) : null}
        </div>
      </footer>
    </article>
  );
}
