"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { DataTable, type FilterConfig } from "../estoque/data-table";
import {
  createOrderColumns,
  type OrderWithDetails,
  type LookupData,
} from "./columns-orders";

type Tab = "all" | "pending" | "completed";

interface PedidosTabsProps {
  orders: OrderWithDetails[];
  lookup: LookupData;
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))].sort();
}

export function PedidosTabs({ orders, lookup }: PedidosTabsProps) {
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const orderColumns = useMemo(() => createOrderColumns(lookup), [lookup]);

  const filteredOrders = useMemo(() => {
    if (activeTab === "pending")
      return orders.filter((o) => o.production_status === "PENDING");
    if (activeTab === "completed")
      return orders.filter((o) => o.production_status === "COMPLETED");
    return orders;
  }, [orders, activeTab]);

  const clientOptions = lookup.clients.map((c) => ({
    value: c.name,
    label: c.name,
  }));

  const filters: FilterConfig[] = [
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
      options: uniqueSorted(orders.map((r) => r.weight?.name)).map((v) => ({
        value: v,
        label: `${v} kg`,
      })),
    },
    {
      columnId: "bag_type_name",
      label: "Tipo de Saca",
      placeholder: "Todos os tipos",
      options: uniqueSorted(orders.map((r) => r.bag_type?.name)).map((v) => ({
        value: v,
        label: v,
      })),
    },
    {
      columnId: "production_status",
      label: "Produção",
      placeholder: "Todos",
      options: [
        { value: "PENDING", label: "Pendente" },
        { value: "COMPLETED", label: "Concluído" },
      ],
    },
    {
      columnId: "billing_status",
      label: "Cobrança",
      placeholder: "Todas",
      options: [
        { value: "BILLED", label: "Faturado" },
        { value: "NOT_BILLED", label: "Em aberto" },
      ],
    },
  ];

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "all", label: "Todos", count: orders.length },
    {
      id: "pending",
      label: "Pendentes",
      count: orders.filter((o) => o.production_status === "PENDING").length,
    },
    {
      id: "completed",
      label: "Concluídos",
      count: orders.filter((o) => o.production_status === "COMPLETED").length,
    },
  ];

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

      <DataTable
        columns={orderColumns}
        data={filteredOrders}
        filters={filters}
        dateFilter={{ columnId: "order_date", placeholder: "Filtrar por data" }}
      />
    </div>
  );
}
