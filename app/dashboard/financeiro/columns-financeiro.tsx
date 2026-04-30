"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Eye, FileImage } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BillingOrder } from "./types";

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-PT");
}

const selectColumn: ColumnDef<BillingOrder> = {
  id: "select",
  header: ({ table }) => (
    <Checkbox
      checked={
        table.getIsAllPageRowsSelected() ||
        (table.getIsSomePageRowsSelected() && "indeterminate")
      }
      onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      aria-label="Selecionar todos"
    />
  ),
  cell: ({ row }) => (
    <Checkbox
      checked={row.getIsSelected()}
      onCheckedChange={(value) => row.toggleSelected(!!value)}
      aria-label="Selecionar linha"
      onClick={(e) => e.stopPropagation()}
    />
  ),
  enableSorting: false,
};

const baseColumns: ColumnDef<BillingOrder>[] = [
  {
    accessorKey: "order_date",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Data Pedido
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => formatDate(row.getValue<string>("order_date")),
  },
  {
    id: "client_name",
    accessorFn: (row) => row.client?.name ?? "—",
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
    accessorFn: (row) => row.weight?.name ?? "—",
    header: "Peso (kg)",
    filterFn: "equalsString",
  },
  {
    id: "bag_type_name",
    accessorFn: (row) => row.bag_type?.name ?? "—",
    header: "Tipo de Saca",
    filterFn: "equalsString",
  },
  {
    accessorKey: "oic",
    header: "OIC",
    cell: ({ row }) => row.getValue<string | null>("oic") || "—",
  },
  {
    accessorKey: "quantity",
    header: "Qtd.",
    cell: ({ row }) =>
      (row.getValue<number>("quantity") ?? 0).toLocaleString("pt-BR"),
  },
];

function BillingOrderViewModal({ order }: { order: BillingOrder }) {
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div>
          <dt className="text-muted-foreground text-xs">Data do Pedido</dt>
          <dd className="font-medium">{formatDate(order.order_date)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Data de Entrega</dt>
          <dd className="font-medium">{formatDate(order.delivery_date)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Cliente</dt>
          <dd className="font-medium">{order.client?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">OIC</dt>
          <dd className="font-medium">{order.oic ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Peso (kg)</dt>
          <dd className="font-medium">{order.weight?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Tipo de Saca</dt>
          <dd className="font-medium">{order.bag_type?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Quantidade</dt>
          <dd className="font-medium">
            {(order.quantity ?? 0).toLocaleString("pt-BR")}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Cobrança</dt>
          <dd>
            <Badge
              variant="outline"
              className={
                order.is_billed
                  ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                  : "border-gray-300 bg-gray-50 text-gray-600 font-medium"
              }
            >
              {order.is_billed ? "Faturado" : "Em aberto"}
            </Badge>
          </dd>
        </div>
        {order.is_billed && (
          <>
            <div>
              <dt className="text-muted-foreground text-xs">NF</dt>
              <dd className="font-medium">{order.billed_nf ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Data Cobrança</dt>
              <dd className="font-medium">{formatDate(order.billed_at)}</dd>
            </div>
          </>
        )}
        <div className="col-span-2">
          <dt className="text-muted-foreground text-xs">Email</dt>
          <dd className="font-medium">{order.email ?? "—"}</dd>
        </div>
        {order.notes && (
          <div className="col-span-2">
            <dt className="text-muted-foreground text-xs">Observações</dt>
            <dd className="font-medium whitespace-pre-wrap">{order.notes}</dd>
          </div>
        )}
      </dl>
      {order.artwork_urls.length > 0 && (
        <div className="pt-2 border-t">
          <p className="text-muted-foreground text-xs mb-1">
            Artes ({order.artwork_urls.length})
          </p>
          <div className="flex flex-col gap-1">
            {order.artwork_urls.map((url, idx) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline text-xs"
              >
                <FileImage className="h-3.5 w-3.5" />
                Abrir arte {idx + 1}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BillingOrderActions({ order }: { order: BillingOrder }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0"
        onClick={() => setOpen(true)}
      >
        <Eye className="h-4 w-4" />
        <span className="sr-only">Ver detalhes</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhes do Pedido</DialogTitle>
          </DialogHeader>
          <BillingOrderViewModal order={order} />
        </DialogContent>
      </Dialog>
    </>
  );
}

const actionsColumn: ColumnDef<BillingOrder> = {
  id: "actions",
  cell: ({ row }) => <BillingOrderActions order={row.original} />,
};

export const pendingColumns: ColumnDef<BillingOrder>[] = [
  selectColumn,
  ...baseColumns,
  {
    accessorKey: "delivery_date",
    header: "Entrega",
    cell: ({ row }) => formatDate(row.getValue<string | null>("delivery_date")),
  },
  actionsColumn,
];

export const billedColumns: ColumnDef<BillingOrder>[] = [
  selectColumn,
  ...baseColumns,
  {
    accessorKey: "billed_nf",
    header: "NF",
    cell: ({ row }) => row.getValue<string | null>("billed_nf") || "—",
  },
  {
    accessorKey: "billed_at",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Data Cobrança
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => formatDate(row.getValue<string | null>("billed_at")),
  },
  actionsColumn,
];
