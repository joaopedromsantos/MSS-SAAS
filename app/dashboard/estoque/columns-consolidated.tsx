"use client";

import { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ConsolidatedInventory } from "@/types/database";

export const columnsConsolidated: ColumnDef<ConsolidatedInventory>[] = [
  {
    id: "client_name",
    accessorFn: (row) => row.client_name,
    filterFn: "equalsString",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Cliente
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
  },
  {
    id: "weight_name",
    accessorFn: (row) => row.weight_name,
    header: "Peso (kg)",
    filterFn: "equalsString",
  },
  {
    id: "bag_type_name",
    accessorFn: (row) => row.bag_type_name,
    header: "Tipo de Saca",
    filterFn: "equalsString",
  },
  {
    accessorKey: "current_balance",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Saldo Atual
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const balance = row.getValue<number>("current_balance") ?? 0;
      return (
        <Badge
          variant={balance >= 0 ? "outline" : "destructive"}
          className={
            balance >= 0
              ? "border-green-500 bg-green-50 text-green-700 font-semibold"
              : "font-semibold"
          }
        >
          {balance.toLocaleString("pt-BR")}
        </Badge>
      );
    },
  },
];
