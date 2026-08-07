"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { cn } from "@/lib/utils";

export interface UnifiedOrderRow {
  channel: string;
  id: string;
  status: string;
  customer: string;
  total: number;
  currency: string;
  date: string;
}

const CHANNEL_CLASS: Record<string, string> = {
  woocommerce: "channel-woo",
  mercadolivre: "channel-ml",
  amazon: "channel-amazon",
  shopee: "channel-shopee",
};

export function OrdersTable({ orders }: { orders: UnifiedOrderRow[] }) {
  const columns = useMemo<ColumnDef<UnifiedOrderRow>[]>(
    () => [
      {
        accessorKey: "channel",
        header: "Canal",
        cell: ({ row }) => (
          <Badge
            variant="outline"
            className={cn("text-xs", CHANNEL_CLASS[row.original.channel])}
          >
            {row.original.channel}
          </Badge>
        ),
      },
      {
        accessorKey: "id",
        header: "Pedido",
        cell: ({ row }) => (
          <span className="font-mono text-xs">#{row.original.id}</span>
        ),
      },
      {
        accessorKey: "customer",
        header: "Cliente",
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.customer}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant="outline" className="text-xs">
            {row.original.status}
          </Badge>
        ),
      },
      {
        accessorKey: "total",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.currency}{" "}
            {row.original.total.toLocaleString("pt-BR", {
              minimumFractionDigits: 2,
            })}
          </span>
        ),
      },
      {
        accessorKey: "date",
        header: "Data",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.date).toLocaleString("pt-BR")}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <DataTable
      columns={columns}
      data={orders}
      pageSize={50}
      emptyMessage="Nenhum pedido encontrado para os filtros atuais."
    />
  );
}
