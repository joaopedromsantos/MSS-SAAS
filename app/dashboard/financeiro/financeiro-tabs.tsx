"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Receipt, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { sanitizeOic } from "@/lib/oic";
import { markOrdersAsUnbilled } from "@/actions/finance";

import { DataTable, type FilterConfig, type TextFilterConfig } from "../estoque/data-table";
import { pendingColumns, billedColumns } from "./columns-financeiro";
import { CobrancaDialog } from "./cobranca-dialog";
import type { BillingOrder, FinanceiroLookup } from "./types";

type Tab = "pending" | "billed";

interface FinanceiroTabsProps {
  pending: BillingOrder[];
  billed: BillingOrder[];
  lookup: FinanceiroLookup;
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))].sort();
}

export function FinanceiroTabs({
  pending,
  billed,
  lookup,
}: FinanceiroTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("pending");
  const [selectedRows, setSelectedRows] = useState<BillingOrder[]>([]);
  const [isCobrancaOpen, setIsCobrancaOpen] = useState(false);
  const [isRevertOpen, setIsRevertOpen] = useState(false);
  const [isReverting, startRevertTransition] = useTransition();

  const clientOptions = lookup.clients.map((c) => ({
    value: c.name,
    label: c.name,
  }));

  const oicTextFilter: TextFilterConfig[] = [
    { columnId: "oic", label: "OIC", placeholder: "Buscar OIC...", sanitize: sanitizeOic },
  ];

  const sharedFilters: FilterConfig[] = useMemo(() => {
    const sourceOrders = activeTab === "pending" ? pending : billed;
    return [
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
    ];
  }, [activeTab, billed, pending, clientOptions]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "pending", label: "Pendentes de Cobrança", count: pending.length },
    { id: "billed", label: "Cobranças Emitidas", count: billed.length },
  ];

  const canGenerate = activeTab === "pending" && selectedRows.length > 0;
  const canRevert = activeTab === "billed" && selectedRows.length > 0;

  function handleOpenCobranca() {
    if (selectedRows.length === 0) return;
    const firstClientId = selectedRows[0].client_id;
    const allSameClient = selectedRows.every((r) => r.client_id === firstClientId);
    if (!allSameClient) {
      toast.error(
        "Selecione apenas pedidos da mesma empresa para gerar a cobrança.",
      );
      return;
    }
    setIsCobrancaOpen(true);
  }

  function handleRevert() {
    if (selectedRows.length === 0) return;
    const ids = selectedRows.map((r) => r.id);
    startRevertTransition(async () => {
      const result = await markOrdersAsUnbilled(ids);
      if (!result?.success) {
        toast.error(result?.error ?? "Falha ao reverter cobrança.");
        return;
      }
      toast.success(
        `${ids.length} pedido(s) voltaram para pendente de cobrança.`,
      );
      setIsRevertOpen(false);
      setSelectedRows([]);
      setTimeout(() => router.refresh(), 200);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-border">
        <div className="flex">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedRows([]);
              }}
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
          <Button
            onClick={handleOpenCobranca}
            disabled={!canGenerate}
            className="md:w-auto"
          >
            <Receipt className="mr-2 h-4 w-4" />
            Gerar Cobrança
            {canGenerate ? ` (${selectedRows.length})` : ""}
          </Button>
        )}

        {activeTab === "billed" && (
          <Button
            variant="outline"
            onClick={() => setIsRevertOpen(true)}
            disabled={!canRevert || isReverting}
            className="md:w-auto"
          >
            <Undo2 className="mr-2 h-4 w-4" />
            Voltar para Pendente
            {canRevert ? ` (${selectedRows.length})` : ""}
          </Button>
        )}
      </div>

      {activeTab === "pending" ? (
        <DataTable
          columns={pendingColumns}
          data={pending}
          filters={sharedFilters}
          textFilters={oicTextFilter}
          dateFilter={{ columnId: "order_date", placeholder: "Filtrar por data" }}
          enableRowSelection
          getRowId={(row) => row.id}
          onSelectionChange={setSelectedRows}
        />
      ) : (
        <DataTable
          columns={billedColumns}
          data={billed}
          filters={sharedFilters}
          textFilters={oicTextFilter}
          dateFilter={{ columnId: "billed_at", placeholder: "Filtrar data cobrança" }}
          enableRowSelection
          getRowId={(row) => row.id}
          onSelectionChange={setSelectedRows}
        />
      )}

      <CobrancaDialog
        open={isCobrancaOpen}
        onOpenChange={(open) => {
          setIsCobrancaOpen(open);
          if (!open) setSelectedRows([]);
        }}
        selectedOrders={selectedRows}
      />

      <Dialog open={isRevertOpen} onOpenChange={setIsRevertOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Voltar para Pendente?</DialogTitle>
            <DialogDescription>
              {selectedRows.length} pedido(s) serão removidos das cobranças
              emitidas e voltarão para pendentes. Os dados de NF e data de
              cobrança serão limpos. Esta ação pode ser refeita gerando a
              cobrança novamente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setIsRevertOpen(false)}
              disabled={isReverting}
            >
              Cancelar
            </Button>
            <Button onClick={handleRevert} disabled={isReverting}>
              {isReverting ? "A reverter..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
