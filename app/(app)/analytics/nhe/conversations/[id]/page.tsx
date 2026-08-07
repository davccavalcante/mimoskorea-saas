import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { readConversation } from "@/lib/ai/history";

export const metadata: Metadata = { title: "NHE · Thread" };

interface ConvPageProps {
  params: Promise<{ id: string }>;
}

export default async function NheConversationPage({ params }: ConvPageProps) {
  const { id } = await params;
  const conversation = await readConversation(decodeURIComponent(id));
  if (!conversation) notFound();

  return (
    <>
      <PageHeader
        eyebrow={`Análise › NHE › ${conversation.thread_id.slice(0, 12)}…`}
        title="Conversa"
        description={`Iniciada ${new Date(conversation.created_at).toLocaleString("pt-BR")}, atualizada ${new Date(conversation.updated_at).toLocaleString("pt-BR")}.`}
        meta={
          <Badge variant="secondary" className="text-xs">
            {conversation.messages.length} mensagens
          </Badge>
        }
      />
      <Section className="flex flex-col gap-3 pt-4">
        {conversation.messages.map((m, i) => (
          <Block
            key={`${m.ts}-${i}`}
            tone={m.role === "user" ? "muted" : "default"}
          >
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="uppercase tracking-wider">
                {m.role === "user" ? "Usuário" : "NHE"}
              </span>
              <span>{new Date(m.ts).toLocaleString("pt-BR")}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm">{m.content}</p>
            {m.tools_used && m.tools_used.length > 0 ? (
              <p className="mt-1 text-[11px] text-muted-foreground">
                Tools: {m.tools_used.join(", ")}
              </p>
            ) : null}
          </Block>
        ))}
      </Section>
    </>
  );
}
