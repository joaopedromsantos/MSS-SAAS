"use client";

import { useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  Eye,
  Truck,
  Undo2,
  AlertTriangle,
  FileImage,
  Image as ImageIcon,
} from "lucide-react";
import { useConfirm } from "@/components/confirm-provider";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { markAsDelivered } from "@/actions/orders";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type DeliveryOrder = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  oic: string | null;
  quantity: number;
  order_date: string;
  delivery_date: string | null;
  delivered_at: string | null;
  is_billed: boolean;
  billed_nf: string | null;
  billed_at: string | null;
  email: string | null;
  notes: string | null;
  artwork_urls: string[];
  production_photo_urls: string[];
  production_status: "PENDING" | "COMPLETED";
  client: { id: string; name: string } | null;
  weight: { id: string; name: string } | null;
  bag_type: { id: string; name: string } | null;
};

export type DeliveryStatus = "pending" | "overdue" | "delivered";

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-PT");
}

function DeliveryViewModal({ order }: { order: DeliveryOrder }) {
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div>
          <dt className="text-muted-foreground text-xs">Data do Pedido</dt>
          <dd className="font-medium">{formatDate(order.order_date)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Entrega Prevista</dt>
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
          <dt className="text-muted-foreground text-xs">Entregue em</dt>
          <dd className="font-medium">{formatDate(order.delivered_at)}</dd>
        </div>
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

      {(order.artwork_urls.length > 0 ||
        order.production_photo_urls.length > 0) && (
        <div className="space-y-2 pt-2 border-t">
          {order.artwork_urls.length > 0 && (
            <div>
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
          {order.production_photo_urls.length > 0 && (
            <div>
              <p className="text-muted-foreground text-xs mb-1">
                Fotos da produção ({order.production_photo_urls.length})
              </p>
              <div className="flex flex-col gap-1">
                {order.production_photo_urls.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline text-xs"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Abrir foto {idx + 1}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DeliveryActions({
  order,
  status,
}: {
  order: DeliveryOrder;
  status: DeliveryStatus;
}) {
  const router = useRouter();
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const confirm = useConfirm();
  const details = [
    { label: "Cliente", value: order.client?.name ?? "—" },
    { label: "OIC", value: order.oic ?? "—" },
    { label: "Quantidade", value: (order.quantity ?? 0).toLocaleString("pt-BR") },
  ];

  const handleMarkDelivered = async () => {
    const ok = await confirm({
      title: "Marcar como entregue?",
      description: "A entrega é registrada com a data e hora de agora. Dá para desfazer depois.",
      details,
      confirmLabel: "Marcar como entregue",
      variant: "default",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await markAsDelivered(order.id);
      if (!result.success) {
        toast.error(result.error ?? "Erro ao marcar como entregue.");
        return;
      }
      toast.success("Pedido marcado como entregue!");
      router.refresh();
    });
  };

  const handleRevertDelivery = async () => {
    const ok = await confirm({
      title: "Desfazer entrega?",
      description: "O pedido volta para as entregas pendentes (ou atrasadas).",
      details,
      confirmLabel: "Desfazer entrega",
      variant: "default",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await markAsDelivered(order.id, { delivered_at: null });
      if (!result.success) {
        toast.error(result.error ?? "Erro ao reverter entrega.");
        return;
      }
      toast.success("Entrega revertida!");
      router.refresh();
    });
  };

  return (
    <div className="flex items-center gap-1 justify-end">
      <Button
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0"
        onClick={() => setIsViewOpen(true)}
      >
        <Eye className="h-4 w-4" />
        <span className="sr-only">Ver detalhes</span>
      </Button>

      {status === "delivered" ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleRevertDelivery}
          disabled={isPending}
          className="h-8 px-2 text-xs"
        >
          <Undo2 className="h-3.5 w-3.5 mr-1" />
          Reverter
        </Button>
      ) : (
        <Button
          variant="default"
          size="sm"
          onClick={handleMarkDelivered}
          disabled={isPending}
          className="h-8 px-2 text-xs"
        >
          <Truck className="h-3.5 w-3.5 mr-1" />
          Entregar
        </Button>
      )}

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhes da Entrega</DialogTitle>
          </DialogHeader>
          <DeliveryViewModal order={order} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

const baseColumns: ColumnDef<DeliveryOrder>[] = [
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

export const pendingColumns: ColumnDef<DeliveryOrder>[] = [
  ...baseColumns,
  {
    accessorKey: "delivery_date",
    header: "Entrega Prevista",
    cell: ({ row }) => formatDate(row.getValue<string | null>("delivery_date")),
  },
  {
    id: "actions",
    cell: ({ row }) => <DeliveryActions order={row.original} status="pending" />,
  },
];

export const overdueColumns: ColumnDef<DeliveryOrder>[] = [
  ...baseColumns,
  {
    accessorKey: "delivery_date",
    header: "Entrega Prevista",
    cell: ({ row }) => {
      const date = row.getValue<string | null>("delivery_date");
      if (!date) return "—";
      const expected = new Date(date);
      const now = new Date();
      expected.setHours(23, 59, 59, 999);
      const diffDays = Math.max(
        0,
        Math.floor((now.getTime() - expected.getTime()) / 86_400_000),
      );
      return (
        <div className="flex items-center gap-2">
          <span>{formatDate(date)}</span>
          <Badge
            variant="outline"
            className="border-red-500 bg-red-50 text-red-700 font-medium"
          >
            <AlertTriangle className="h-3 w-3 mr-1" />
            {diffDays > 0 ? `${diffDays}d atraso` : "Atrasada"}
          </Badge>
        </div>
      );
    },
  },
  {
    id: "actions",
    cell: ({ row }) => <DeliveryActions order={row.original} status="overdue" />,
  },
];

export const deliveredColumns: ColumnDef<DeliveryOrder>[] = [
  ...baseColumns,
  {
    accessorKey: "delivery_date",
    header: "Entrega Prevista",
    cell: ({ row }) => formatDate(row.getValue<string | null>("delivery_date")),
  },
  {
    accessorKey: "delivered_at",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Entregue em
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => formatDate(row.getValue<string | null>("delivered_at")),
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <DeliveryActions order={row.original} status="delivered" />
    ),
  },
];
