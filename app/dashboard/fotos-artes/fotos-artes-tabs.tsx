"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DateRangePicker,
  type DateRange,
} from "@/components/ui/date-range-picker";
import { cn } from "@/lib/utils";
import { sanitizeOic } from "@/lib/oic";

import { GalleryGrid } from "./gallery-grid";
import type { FotosArtesLookup, GalleryItem } from "./types";

type Tab = "fotos" | "artes";

interface FotosArtesTabsProps {
  fotos: GalleryItem[];
  artes: GalleryItem[];
  lookup: FotosArtesLookup;
}

const ALL_VALUE = "__all__";

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))].sort();
}

function applyFilters(
  items: GalleryItem[],
  filters: {
    dateRange?: DateRange;
    client?: string;
    weight?: string;
    bagType?: string;
    oic?: string;
  },
): GalleryItem[] {
  return items.filter((item) => {
    if (filters.client && item.client_name !== filters.client) return false;
    if (filters.weight && item.weight_name !== filters.weight) return false;
    if (filters.bagType && item.bag_type_name !== filters.bagType) return false;
    if (filters.oic) {
      const q = filters.oic.trim().toLowerCase();
      if (!item.oic || !item.oic.toLowerCase().includes(q)) return false;
    }

    if (filters.dateRange?.from || filters.dateRange?.to) {
      const itemDate = new Date(item.order_date);
      if (Number.isNaN(itemDate.getTime())) return false;
      const ts = itemDate.getTime();
      // Quando apenas `from` ou `to` existe, tratamos como "somente esse dia"
      const startSource = filters.dateRange.from ?? filters.dateRange.to;
      const endSource = filters.dateRange.to ?? filters.dateRange.from;
      if (startSource) {
        const start = new Date(startSource);
        start.setHours(0, 0, 0, 0);
        if (ts < start.getTime()) return false;
      }
      if (endSource) {
        const end = new Date(endSource);
        end.setHours(23, 59, 59, 999);
        if (ts > end.getTime()) return false;
      }
    }
    return true;
  });
}

export function FotosArtesTabs({
  fotos,
  artes,
  lookup,
}: FotosArtesTabsProps) {
  const [activeTab, setActiveTab] = useState<Tab>("fotos");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [client, setClient] = useState<string>(ALL_VALUE);
  const [weight, setWeight] = useState<string>(ALL_VALUE);
  const [bagType, setBagType] = useState<string>(ALL_VALUE);
  const [oic, setOic] = useState<string>("");

  const sourceItems = activeTab === "fotos" ? fotos : artes;

  const clientOptions = useMemo(
    () => lookup.clients.map((c) => ({ value: c.name, label: c.name })),
    [lookup.clients],
  );

  const weightOptions = useMemo(
    () =>
      uniqueSorted(sourceItems.map((i) => i.weight_name)).map((v) => ({
        value: v,
        label: `${v} kg`,
      })),
    [sourceItems],
  );

  const bagTypeOptions = useMemo(
    () =>
      uniqueSorted(sourceItems.map((i) => i.bag_type_name)).map((v) => ({
        value: v,
        label: v,
      })),
    [sourceItems],
  );

  const filteredItems = useMemo(
    () =>
      applyFilters(sourceItems, {
        dateRange,
        client: client === ALL_VALUE ? undefined : client,
        weight: weight === ALL_VALUE ? undefined : weight,
        bagType: bagType === ALL_VALUE ? undefined : bagType,
        oic: oic.trim() || undefined,
      }),
    [sourceItems, dateRange, client, weight, bagType, oic],
  );

  const activeDropdownFilters =
    [client, weight, bagType].filter((v) => v !== ALL_VALUE).length +
    (oic.trim() ? 1 : 0);

  function clearDropdownFilters() {
    setClient(ALL_VALUE);
    setWeight(ALL_VALUE);
    setBagType(ALL_VALUE);
    setOic("");
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "fotos", label: "Fotos (sacarias prontas)", count: fotos.length },
    { id: "artes", label: "Artes (enviadas)", count: artes.length },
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

      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker
          value={dateRange}
          onChange={setDateRange}
          placeholder="Filtrar por data"
        />

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            OIC:
          </span>
          <Input
            className="h-8 min-w-[120px] w-auto text-sm"
            placeholder="Buscar OIC..."
            value={oic}
            onChange={(e) => setOic(sanitizeOic(e.target.value))}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            Cliente:
          </span>
          <Select value={client} onValueChange={setClient}>
            <SelectTrigger className="h-8 min-w-[140px] w-auto text-sm">
              <SelectValue placeholder="Todos os clientes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todos os clientes</SelectItem>
              {clientOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            Peso:
          </span>
          <Select value={weight} onValueChange={setWeight}>
            <SelectTrigger className="h-8 min-w-[120px] w-auto text-sm">
              <SelectValue placeholder="Todos os pesos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todos os pesos</SelectItem>
              {weightOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            Tipo de Saca:
          </span>
          <Select value={bagType} onValueChange={setBagType}>
            <SelectTrigger className="h-8 min-w-[140px] w-auto text-sm">
              <SelectValue placeholder="Todos os tipos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todos os tipos</SelectItem>
              {bagTypeOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activeDropdownFilters > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearDropdownFilters}
            className="h-8 text-muted-foreground hover:text-foreground gap-1"
          >
            <X className="h-3.5 w-3.5" />
            Limpar ({activeDropdownFilters})
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Mostrando {filteredItems.length} de {sourceItems.length}{" "}
        {activeTab === "fotos" ? "foto(s)" : "arte(s)"}.
      </p>

      <GalleryGrid
        items={filteredItems}
        emptyMessage={
          activeTab === "fotos"
            ? "Nenhuma foto de sacaria encontrada com os filtros aplicados."
            : "Nenhuma arte enviada encontrada com os filtros aplicados."
        }
      />
    </div>
  );
}
