import { ChatTeardropDots } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { listConversations } from "@/lib/ai/history";
import {
  type ConversationRow,
  ConversationsTable,
} from "./conversations-table";

export const metadata: Metadata = { title: "NHE · Conversas" };

/**
 * Lists NHE threads persisted in `data/state/ai-conversations/{id}.yaml`.
 * Each turn is written by the `/api/nhe` API when `body.threadId` is sent
 * (the client in `lib/use-nhe-chat.ts` generates/persists the id in
 * sessionStorage).
 */
export default async function NheConversationsPage() {
  await connection();
  const conversations = await listConversations(50);

  return (
    <>
      <PageHeader
        eyebrow="Análise › NHE"
        title="Conversas com o assistente"
        description="Histórico das interações com NHE/HIM. Cada thread é uma sessão de chat (sessão por aba do browser)."
        meta={
          <Badge variant="secondary" className="gap-1.5">
            <ChatTeardropDots className="size-3.5" aria-hidden />{" "}
            {conversations.length} threads
          </Badge>
        }
      />

      <Section className="pt-4">
        {conversations.length === 0 ? (
          <Block padded={false} className="overflow-hidden">
            <IntegrationEmpty
              channels={["data/state/ai-conversations/{id}.yaml"]}
              message="Sem conversas registradas. Abra o NHE (Cmd/Ctrl+I) e converse: os turnos aparecem aqui."
              className="border-0 py-16"
            />
          </Block>
        ) : (
          <Block padded={false} className="overflow-hidden">
            <div className="p-4">
              <ConversationsTable
                rows={conversations.map<ConversationRow>((c) => ({
                  threadId: c.thread_id,
                  user: c.user_email ?? "—",
                  messageCount: c.messages.length,
                  updatedAt: c.updated_at,
                  snippet:
                    [...c.messages].reverse().find((m) => m.role === "user")
                      ?.content ?? "—",
                }))}
              />
            </div>
          </Block>
        )}
      </Section>
    </>
  );
}
