import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader
        eyebrow="404"
        title="Página não encontrada"
        description="Este endereço não existe no painel. Verifique o link ou volte ao Dashboard para navegar pelas áreas disponíveis."
      />
      <Section>
        <Block className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="max-w-md text-sm text-muted-foreground">
            Todos os módulos do painel estão ativos e acessíveis pelo menu
            lateral. Se você chegou aqui por um link salvo, ele pode estar
            desatualizado ou conter um erro de digitação.
          </p>
          <Button
            asChild
            className="bg-foreground text-background hover:bg-foreground/90"
          >
            <Link href="/dashboard">
              <ArrowLeft className="mr-2 size-4" />
              Voltar ao Dashboard
            </Link>
          </Button>
        </Block>
      </Section>
    </>
  );
}
