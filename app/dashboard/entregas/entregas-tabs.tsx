"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { DataTable, type FilterConfig, type TextFilterConfig } from "../estoque/data-table";
import {
  pendingColumns,
  overdueColumns,
  deliveredColumns,
  type DeliveryOrder,
} from "./columns-entregas";
import { entregasExport } from "./export-config";
import { sanitizeOic } from "@/lib/oic";

type Tab = "pending" | "overdue" | "delivered";

interface EntregasTabsProps {
  pending: DeliveryOrder[];
  overdue: DeliveryOrder[];
  delivered: DeliveryOrder[];
  lookup: {
    clients: { id: string; name: string }[];
    weights: { id: string; name: string }[];
    bagTypes: { id: string; name: string }[];
  };
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))].sort();
}

export function EntregasTabs({
  pending,
  overdue,
  delivered,
  lookup,
}: EntregasTabsProps) {
  const [activeTab, setActiveTab] = useState<Tab>("pending");

  const sourceOrders = useMemo(() => {
    if (activeTab === "pending") return pending;
    if (activeTab === "overdue") return overdue;
    return delivered;
  }, [activeTab, pending, overdue, delivered]);

  const clientOptions = lookup.clients.map((c) => ({
    value: c.name,
    label: c.name,
  }));

  const textFilters: TextFilterConfig[] = [
    { columnId: "oic", label: "OIC", placeholder: "Buscar OIC...", sanitize: sanitizeOic },
  ];

  const filters: FilterConfig[] = useMemo(
    () => [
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
        options: uniqueSorted(sourceOrders.map((r) => r.weight?.name)).map(
          (v) => ({ value: v, label: `${v} kg` }),
        ),
      },
      {
        columnId: "bag_type_name",
        label: "Tipo de Saca",
        placeholder: "Todos os tipos",
        options: uniqueSorted(sourceOrders.map((r) => r.bag_type?.name)).map(
          (v) => ({ value: v, label: v }),
        ),
      },
    ],
    [sourceOrders, clientOptions],
  );

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "pending", label: "Pendentes", count: pending.length },
    { id: "overdue", label: "Atrasadas", count: overdue.length },
    { id: "delivered", label: "Entregues", count: delivered.length },
  ];

  const dateColumnId =
    activeTab === "delivered" ? "delivered_at" : "delivery_date";
  const datePlaceholder =
    activeTab === "delivered"
      ? "Filtrar data entrega"
      : "Filtrar entrega prevista";

  return (
    <div className="space-y-4">
      <div className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            <span className="ml-2 text-xs text-muted-foreground">
              ({tab.count})
            </span>
          </button>
        ))}
      </div>

      {activeTab === "pending" && (
        <DataTable
          columns={pendingColumns}
          data={pending}
          filters={filters}
          textFilters={textFilters}
          dateFilter={{ columnId: dateColumnId, placeholder: datePlaceholder }}
          exportConfig={entregasExport("pending")}
        />
      )}
      {activeTab === "overdue" && (
        <DataTable
          columns={overdueColumns}
          data={overdue}
          filters={filters}
          textFilters={textFilters}
          dateFilter={{ columnId: dateColumnId, placeholder: datePlaceholder }}
          exportConfig={entregasExport("overdue")}
        />
      )}
      {activeTab === "delivered" && (
        <DataTable
          columns={deliveredColumns}
          data={delivered}
          filters={filters}
          textFilters={textFilters}
          dateFilter={{ columnId: dateColumnId, placeholder: datePlaceholder }}
          exportConfig={entregasExport("delivered")}
        />
      )}
    </div>
  );
}
