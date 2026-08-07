import { cn } from "@/lib/utils";

/* ============================================================
   Inner layers of a page (outermost to innermost):
     Section → Block → Card

   - Section: semantic grouper of an area (with an optional title).
   - Block:   neutral visual container with padding/border. Equivalent to
              the design system's "block". Real cards live in /ui/card.
   ============================================================ */

export type SectionProps = React.HTMLAttributes<HTMLElement> & {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  /** Surface variant (default = transparent over the page background). */
  surface?: "transparent" | "muted" | "inverted";
};

export function Section({
  title,
  description,
  actions,
  surface = "transparent",
  className,
  children,
  ...props
}: SectionProps) {
  return (
    <section
      className={cn(
        "px-6 py-6",
        surface === "muted" && "bg-surface-muted",
        surface === "inverted" &&
          "bg-surface-inverted text-surface-inverted-foreground",
        className,
      )}
      {...props}
    >
      {(title || description || actions) && (
        <div className="mb-4 flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-0.5">
            {title ? (
              <h2 className="text-base font-semibold tracking-tight">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex items-center gap-2">{actions}</div>
          ) : null}
        </div>
      )}
      {children}
    </section>
  );
}

export type BlockProps = React.HTMLAttributes<HTMLDivElement> & {
  /** When true applies the default inner padding. */
  padded?: boolean;
  /** Surface variants coherent with the tokens. */
  tone?: "default" | "muted" | "inverted";
};

export function Block({
  padded = true,
  tone = "default",
  className,
  children,
  ...props
}: BlockProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border",
        tone === "default" && "bg-card text-card-foreground",
        tone === "muted" && "bg-surface-muted text-foreground",
        tone === "inverted" &&
          "bg-surface-inverted text-surface-inverted-foreground border-transparent",
        padded && "p-5",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
