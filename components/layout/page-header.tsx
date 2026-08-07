import { cn } from "@/lib/utils";

export type PageHeaderProps = {
  eyebrow?: string | undefined;
  title: string;
  description?: string | undefined;
  /** Slot to the right of the title (e.g. <LivePulse />). */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string | undefined;
};

/**
 * Layer: Header.
 * Header of a page/module content area.
 * Not to be confused with the global Topbar (the AppTopbar component).
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 border-b border-border px-6 py-5 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="flex flex-col gap-1.5">
        {eyebrow ? (
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {eyebrow}
          </span>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl text-balance">
            {title}
          </h1>
          {meta ? <span className="hidden md:inline-flex">{meta}</span> : null}
        </div>
        {meta ? <span className="md:hidden">{meta}</span> : null}
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground text-pretty">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
