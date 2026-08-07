"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { useMemo } from "react";

import { DataTable } from "@/components/ui/data-table";

export interface ConversationRow {
  threadId: string;
  user: string;
  messageCount: number;
  updatedAt: string;
  snippet: string;
}

export function ConversationsTable({ rows }: { rows: ConversationRow[] }) {
  const columns = useMemo<ColumnDef<ConversationRow>[]>(
    () => [
      {
        accessorKey: "threadId",
        header: "Thread",
        cell: ({ row }) => (
          <Link
            href={`/analytics/nhe/conversations/${encodeURIComponent(row.original.threadId)}`}
            className="font-mono text-xs hover:underline"
          >
            {row.original.threadId.slice(0, 12)}…
          </Link>
        ),
      },
      {
        accessorKey: "user",
        header: "Usuário",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.user}
          </span>
        ),
      },
      {
        accessorKey: "messageCount",
        header: "Mensagens",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.messageCount}</span>
        ),
      },
      {
        accessorKey: "updatedAt",
        header: "Atualizado",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.updatedAt).toLocaleString("pt-BR")}
          </span>
        ),
      },
      {
        accessorKey: "snippet",
        header: "Trecho",
        cell: ({ row }) => (
          <span className="block max-w-md truncate text-xs text-muted-foreground">
            {row.original.snippet}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      pageSize={25}
      searchPlaceholder="Buscar por thread, usuário ou trecho..."
      emptyMessage="Nenhuma conversa encontrada."
    />
  );
}
