"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { DataTable, type FilterConfig } from "./data-table";
import { columnsConsolidated } from "./columns-consolidated";
import {
  createMovementColumns,
  type MovementWithDetails,
  type LookupData,
} from "./columns-movements";
import type { ConsolidatedInventory } from "@/types/database";
import { consolidatedExport, movementsExport } from "./export-config";

type Tab = "consolidated" | "movements";

interface EstoqueTabsProps {
  consolidated: ConsolidatedInventory[];
  movements: MovementWithDetails[];
  lookup: LookupData;
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))].sort();
}

export function EstoqueTabs({
  consolidated,
  movements,
  lookup,
}: EstoqueTabsProps) {
  const [activeTab, setActiveTab] = useState<Tab>("consolidated");
  const movementColumns = createMovementColumns(lookup);

  const clientOptions = lookup.clients.map((c) => ({
    value: c.name,
    label: c.name,
  }));

  // Consolidated filters
  const consolidatedFilters: FilterConfig[] = [
    {
      columnId: "client_name",
      label: "Cliente",
      placeholder: "Todos os clientes",
      options: clientOptions,
    },
    {
      columnId: "weight_name",
      label: "Peso",
      placeholder: "Todos os pesos",
      options: uniqueSorted(consolidated.map((r) => r.weight_name)).map(
        (v) => ({ value: v, label: `${v} kg` }),
      ),
    },
    {
      columnId: "bag_type_name",
      label: "Tipo de Saca",
      placeholder: "Todos os tipos",
      options: uniqueSorted(consolidated.map((r) => r.bag_type_name)).map(
        (v) => ({ value: v, label: v }),
      ),
    },
  ];

  // Movements filters
  const movementsFilters: FilterConfig[] = [
    {
      columnId: "client_name",
      label: "Cliente",
      placeholder: "Todos os clientes",
      options: clientOptions,
    },
    {
      columnId: "weight_name",
      label: "Peso",
      placeholder: "Todos os pesos",
      options: uniqueSorted(movements.map((r) => r.weight?.name)).map((v) => ({
        value: v,
        label: `${v} kg`,
      })),
    },
    {
      columnId: "bag_type_name",
      label: "Tipo de Saca",
      placeholder: "Todos os tipos",
      options: uniqueSorted(movements.map((r) => r.bag_type?.name)).map(
        (v) => ({ value: v, label: v }),
      ),
    },
    {
      columnId: "type",
      label: "Tipo",
      placeholder: "Entrada e Saída",
      options: [
        { value: "IN", label: "Entrada" },
        { value: "OUT", label: "Saída" },
      ],
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab("consolidated")}
          className={cn(
            "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
            activeTab === "consolidated"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          Saldo Consolidado
        </button>
        <button
          onClick={() => setActiveTab("movements")}
          className={cn(
            "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
            activeTab === "movements"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          Movimentações
        </button>
      </div>

      {activeTab === "consolidated" ? (
        <DataTable
          columns={columnsConsolidated}
          data={consolidated}
          filters={consolidatedFilters}
          exportConfig={consolidatedExport}
        />
      ) : (
        <DataTable
          columns={movementColumns}
          data={movements}
          filters={movementsFilters}
          dateFilter={{ columnId: "movement_date", placeholder: "Filtrar por data" }}
          exportConfig={movementsExport}
        />
      )}
    </div>
  );
}
