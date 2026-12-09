"use client";

import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, List, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable, type FilterConfig, type TextFilterConfig } from "../estoque/data-table";
import {
  createOrderColumns,
  type OrderWithDetails,
  type LookupData,
} from "./columns-orders";
import { OrderCards } from "./order-cards";
import { pedidosExport } from "./export-config";
import { ExportMenu } from "@/components/export-menu";
import type { TableExportConfig } from "@/lib/export/table-export";
import { sanitizeOic } from "@/lib/oic";
import type { RoleType } from "@/types/database";

type Tab = "all" | "pending" | "completed";
type ViewMode = "table" | "cards";

const VIEW_MODE_KEY = "pedidos:viewMode";
const ALL_VALUE = "__all__";

interface PedidosTabsProps {
  orders: OrderWithDetails[];
  lookup: LookupData;
  role: RoleType;
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))].sort();
}

function useViewMode(): [ViewMode, (m: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>("table");

  useEffect(() => {
    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    const saved = localStorage.getItem(VIEW_MODE_KEY) as ViewMode | null;
    setMode(isMobile ? "cards" : (saved ?? "table"));
  }, []);

  function handleSetMode(m: ViewMode) {
    setMode(m);
    localStorage.setItem(VIEW_MODE_KEY, m);
  }

  return [mode, handleSetMode];
}

export function PedidosTabs({ orders, lookup, role }: PedidosTabsProps) {
  const [activeTab, setActiveTab] = useState<Tab>("pending");
  const [viewMode, setViewMode] = useViewMode();
  const orderColumns = useMemo(
    () => createOrderColumns(lookup, role),
    [lookup, role],
  );

  // Card-mode filter state (table mode uses DataTable's internal state)
  const [cardOic, setCardOic] = useState("");
  const [cardClient, setCardClient] = useState(ALL_VALUE);
  const [cardWeight, setCardWeight] = useState(ALL_VALUE);
  const [cardBagType, setCardBagType] = useState(ALL_VALUE);

  const tabFiltered = useMemo(() => {
    if (activeTab === "pending")
      return orders.filter((o) => o.production_status === "PENDING");
    if (activeTab === "completed")
      return orders.filter((o) => o.production_status === "COMPLETED");
    return orders;
  }, [orders, activeTab]);

  // Apply card-mode filters on top of tab filter
  const cardFiltered = useMemo(() => {
    return tabFiltered.filter((o) => {
      if (cardOic && !o.oic?.toLowerCase().includes(cardOic.toLowerCase()))
        return false;
      if (cardClient !== ALL_VALUE && o.client?.name !== cardClient)
        return false;
      if (cardWeight !== ALL_VALUE && o.weight?.name !== cardWeight)
        return false;
      if (cardBagType !== ALL_VALUE && o.bag_type?.name !== cardBagType)
        return false;
      return true;
    });
  }, [tabFiltered, cardOic, cardClient, cardWeight, cardBagType]);

  const hasCardFilters =
    cardOic !== "" ||
    cardClient !== ALL_VALUE ||
    cardWeight !== ALL_VALUE ||
    cardBagType !== ALL_VALUE;

  function clearCardFilters() {
    setCardOic("");
    setCardClient(ALL_VALUE);
    setCardWeight(ALL_VALUE);
    setCardBagType(ALL_VALUE);
  }

  const clientOptions = uniqueSorted(orders.map((r) => r.client?.name));
  const weightOptions = uniqueSorted(orders.map((r) => r.weight?.name));
  const bagTypeOptions = uniqueSorted(orders.map((r) => r.bag_type?.name));

  const textFilters: TextFilterConfig[] = [
    { columnId: "oic", label: "OIC", placeholder: "Buscar OIC...", sanitize: sanitizeOic },
  ];

  const filters: FilterConfig[] = [
    {
      columnId: "client_name",
      label: "Cliente",
      placeholder: "Todos os clientes",
      options: lookup.clients.map((c) => ({ value: c.name, label: c.name })),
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
  ];

  const tabs: { id: Tab; label: string; count: number }[] = [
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
    { id: "all", label: "Todos", count: orders.length },
  ];

  const isCards = viewMode === "cards";

  const exportConfig = useMemo(() => pedidosExport(activeTab), [activeTab]);

  function describeCardFilters(): string[] {
    const out: string[] = [];
    if (cardOic) out.push(`OIC: ${cardOic}`);
    if (cardClient !== ALL_VALUE) out.push(`Cliente: ${cardClient}`);
    if (cardWeight !== ALL_VALUE) out.push(`Peso: ${cardWeight} kg`);
    if (cardBagType !== ALL_VALUE) out.push(`Tipo de Saca: ${cardBagType}`);
    return out;
  }

  const cardExport = {
    config: exportConfig,
    getRows: () => cardFiltered,
    getFilters: describeCardFilters,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-border">
        <div className="flex">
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

        {/* Toggle table/cards — hidden on mobile (always cards) */}
        <div className="hidden md:flex items-center gap-1 pb-1">
          <Button
            variant={!isCards ? "secondary" : "ghost"}
            size="icon"
            className="h-8 w-8"
            onClick={() => setViewMode("table")}
            title="Visualização em tabela"
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            variant={isCards ? "secondary" : "ghost"}
            size="icon"
            className="h-8 w-8"
            onClick={() => setViewMode("cards")}
            title="Visualização em cards"
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Mobile: always cards */}
      <div className="md:hidden space-y-3">
        <CardFilterBar
          oic={cardOic}
          setOic={setCardOic}
          client={cardClient}
          setClient={setCardClient}
          weight={cardWeight}
          setWeight={setCardWeight}
          bagType={cardBagType}
          setBagType={setCardBagType}
          clientOptions={clientOptions}
          weightOptions={weightOptions}
          bagTypeOptions={bagTypeOptions}
          hasFilters={hasCardFilters}
          onClear={clearCardFilters}
          exportProps={cardExport}
        />
        <OrderCards orders={cardFiltered} lookup={lookup} role={role} />
      </div>

      {/* Desktop: depends on viewMode */}
      <div className="hidden md:block">
        {!isCards ? (
          <DataTable
            columns={orderColumns}
            data={tabFiltered}
            filters={filters}
            textFilters={textFilters}
            dateFilter={{ columnId: "order_date", placeholder: "Filtrar por data" }}
            exportConfig={exportConfig}
          />
        ) : (
          <div className="space-y-3">
            <CardFilterBar
              oic={cardOic}
              setOic={setCardOic}
              client={cardClient}
              setClient={setCardClient}
              weight={cardWeight}
              setWeight={setCardWeight}
              bagType={cardBagType}
              setBagType={setCardBagType}
              clientOptions={clientOptions}
              weightOptions={weightOptions}
              bagTypeOptions={bagTypeOptions}
              hasFilters={hasCardFilters}
              onClear={clearCardFilters}
              exportProps={cardExport}
            />
            <OrderCards orders={cardFiltered} lookup={lookup} role={role} />
          </div>
        )}
      </div>
    </div>
  );
}

interface CardFilterBarProps {
  oic: string;
  setOic: (v: string) => void;
  client: string;
  setClient: (v: string) => void;
  weight: string;
  setWeight: (v: string) => void;
  bagType: string;
  setBagType: (v: string) => void;
  clientOptions: string[];
  weightOptions: string[];
  bagTypeOptions: string[];
  hasFilters: boolean;
  onClear: () => void;
  exportProps: {
    config: TableExportConfig<OrderWithDetails>;
    getRows: () => OrderWithDetails[];
    getFilters: () => string[];
  };
}

function CardFilterBar({
  oic,
  setOic,
  client,
  setClient,
  weight,
  setWeight,
  bagType,
  setBagType,
  clientOptions,
  weightOptions,
  bagTypeOptions,
  hasFilters,
  onClear,
  exportProps,
}: CardFilterBarProps) {
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <Input
        placeholder="Buscar OIC..."
        value={oic}
        onChange={(e) => setOic(sanitizeOic(e.target.value))}
        className="h-9 w-36 text-sm"
      />

      <Select value={client} onValueChange={setClient}>
        <SelectTrigger className="h-9 w-40 text-sm">
          <SelectValue placeholder="Todos os clientes" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Todos os clientes</SelectItem>
          {clientOptions.map((v) => (
            <SelectItem key={v} value={v}>
              {v}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={weight} onValueChange={setWeight}>
        <SelectTrigger className="h-9 w-40 text-sm">
          <SelectValue placeholder="Todos os pesos" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Todos os pesos</SelectItem>
          {weightOptions.map((v) => (
            <SelectItem key={v} value={v}>
              {v} kg
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={bagType} onValueChange={setBagType}>
        <SelectTrigger className="h-9 w-36 text-sm">
          <SelectValue placeholder="Todos os tipos" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Todos os tipos</SelectItem>
          {bagTypeOptions.map((v) => (
            <SelectItem key={v} value={v}>
              {v}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          className="h-9 px-2 text-muted-foreground"
          onClick={onClear}
        >
          <X className="h-4 w-4 mr-1" />
          Limpar
        </Button>
      )}

      <div className="ml-auto">
        <ExportMenu {...exportProps} className="h-9 gap-1.5" />
      </div>
    </div>
  );
}
