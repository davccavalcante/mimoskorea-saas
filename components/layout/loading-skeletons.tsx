import { Block, Section } from "./section";

/**
 * Skeletons shared by the app router's `loading.tsx` files.
 *
 * We keep 2 variants (list vs detail) to cover 99% of the cases.
 * Each route wraps `<Section>` just like the real component to align
 * dimensions and avoid layout shift when the suspense resolves.
 */

interface ListLoadingProps {
  /** Number of placeholder rows. */
  rows?: number;
}

export function ListLoading({ rows = 12 }: ListLoadingProps) {
  return (
    <Section className="pt-4">
      <Block padded={false} className="overflow-hidden">
        <div className="flex h-12 animate-pulse items-center gap-3 border-b border-border p-3">
          <div className="h-9 flex-1 rounded-md bg-muted/50" />
          <div className="h-9 w-32 rounded-md bg-muted/50" />
          <div className="h-9 w-32 rounded-md bg-muted/50" />
        </div>
        <div className="divide-y divide-border/50">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex h-10 animate-pulse items-center gap-4 px-4"
            >
              <div className="h-3 w-24 rounded bg-muted/50" />
              <div className="h-3 flex-1 rounded bg-muted/50" />
              <div className="h-3 w-20 rounded bg-muted/50" />
              <div className="h-3 w-20 rounded bg-muted/50" />
              <div className="h-3 w-12 rounded bg-muted/50" />
            </div>
          ))}
        </div>
      </Block>
    </Section>
  );
}

export function DetailLoading() {
  return (
    <Section className="flex flex-col gap-4 pt-4">
      <Block className="space-y-3">
        <div className="h-6 w-1/3 animate-pulse rounded bg-muted/50" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted/50" />
        <div className="flex gap-2 pt-2">
          <div className="h-7 w-20 animate-pulse rounded-md bg-muted/50" />
          <div className="h-7 w-24 animate-pulse rounded-md bg-muted/50" />
        </div>
      </Block>
      <div className="grid gap-4 md:grid-cols-2">
        <Block className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex animate-pulse items-center gap-3">
              <div className="h-3 w-24 rounded bg-muted/50" />
              <div className="h-3 flex-1 rounded bg-muted/50" />
            </div>
          ))}
        </Block>
        <Block className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex animate-pulse items-center gap-3">
              <div className="h-3 w-24 rounded bg-muted/50" />
              <div className="h-3 flex-1 rounded bg-muted/50" />
            </div>
          ))}
        </Block>
      </div>
    </Section>
  );
}

export function ChartLoading() {
  return (
    <Section className="flex flex-col gap-4 pt-4">
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Block key={i} className="space-y-2">
            <div className="h-4 w-24 animate-pulse rounded bg-muted/50" />
            <div className="h-7 w-16 animate-pulse rounded bg-muted/50" />
            <div className="h-3 w-20 animate-pulse rounded bg-muted/50" />
          </Block>
        ))}
      </div>
      <Block className="overflow-hidden">
        <div className="h-72 w-full animate-pulse rounded bg-muted/50" />
      </Block>
    </Section>
  );
}
