"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";

export interface MlOrderRow {
  id: number;
  buyer: string;
  status: string;
  itemCount: number;
  total: number;
  currency: string;
  date: string;
}

export function MercadolivreOrdersTable({ rows }: { rows: MlOrderRow[] }) {
  const columns = useMemo<ColumnDef<MlOrderRow>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Pedido",
        cell: ({ row }) => (
          <Link
            href={`/sales/mercadolivre/orders/${row.original.id}`}
            className="font-mono text-xs hover:underline"
          >
            #{row.original.id}
          </Link>
        ),
      },
      {
        accessorKey: "buyer",
        header: "Comprador",
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.buyer}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant="outline" className="channel-ml text-xs">
            {row.original.status}
          </Badge>
        ),
      },
      {
        accessorKey: "itemCount",
        header: "Itens",
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.itemCount}
          </span>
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
      data={rows}
      pageSize={25}
      searchPlaceholder="Buscar por pedido, comprador ou status..."
      emptyMessage="Nenhum pedido nos últimos 30 dias."
    />
  );
}
