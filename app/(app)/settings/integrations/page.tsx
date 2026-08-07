import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { IntegrationCatalog } from "@/components/settings/integration-catalog";

export const metadata: Metadata = { title: "Integrações" };

export default function IntegrationsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Configurações"
        title="Integrações"
        description="Status real cruzando envs locais com último sync persistido em data/state/integrations.yaml."
      />
      <Section>
        <Suspense fallback={<CatalogSkeleton />}>
          <IntegrationCatalog />
        </Suspense>
      </Section>
    </>
  );
}

function CatalogSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-44 animate-pulse rounded-lg border border-border bg-muted/30"
        />
      ))}
    </div>
  );
}
