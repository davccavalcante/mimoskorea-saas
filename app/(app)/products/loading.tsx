import { Block, Section } from "@/components/layout/section";

export default function Loading() {
  return (
    <Section className="pt-4">
      <Block padded={false} className="overflow-hidden">
        <div className="flex h-12 animate-pulse items-center gap-3 border-b border-border p-3">
          <div className="h-9 flex-1 rounded-md bg-muted/50" />
          <div className="h-9 w-32 rounded-md bg-muted/50" />
          <div className="h-9 w-32 rounded-md bg-muted/50" />
        </div>
        <div className="divide-y divide-border/50">
          {Array.from({ length: 12 }).map((_, i) => (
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
