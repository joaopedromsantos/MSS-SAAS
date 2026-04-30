"use client";

import { useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  Eye,
  MoreHorizontal,
  Pencil,
  Trash,
  ArrowUpDown,
  CheckCircle2,
  FileImage,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { deleteOrder } from "@/actions/orders";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OrderForm } from "./order-form";
import { ProductionForm } from "./production-form";

export type OrderWithDetails = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  oic: string | null;
  quantity: number;
  order_date: string;
  delivery_date: string | null;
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

export type LookupData = {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
};

function OrderViewModal({ order }: { order: OrderWithDetails }) {
  const fmt = (v: string | null | undefined) =>
    v ? new Date(v).toLocaleDateString("pt-PT") : "—";

  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div>
          <dt className="text-muted-foreground text-xs">Data do Pedido</dt>
          <dd className="font-medium">{fmt(order.order_date)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Data de Entrega</dt>
          <dd className="font-medium">{fmt(order.delivery_date)}</dd>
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
          <dt className="text-muted-foreground text-xs">Produção</dt>
          <dd>
            <Badge
              variant="outline"
              className={
                order.production_status === "COMPLETED"
                  ? "border-green-500 bg-green-50 text-green-700 font-medium"
                  : "border-amber-400 bg-amber-50 text-amber-700 font-medium"
              }
            >
              {order.production_status === "COMPLETED" ? "Concluído" : "Pendente"}
            </Badge>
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
          <div>
            <dt className="text-muted-foreground text-xs">NF</dt>
            <dd className="font-medium">{order.billed_nf ?? "—"}</dd>
          </div>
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

const OrderActions = ({
  order,
  lookup,
}: {
  order: OrderWithDetails;
  lookup: LookupData;
}) => {
  const router = useRouter();
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isProductionOpen, setIsProductionOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    if (!confirm("Tem a certeza que deseja apagar este pedido?")) return;
    startTransition(async () => {
      const result = await deleteOrder(order.id);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Pedido apagado!");
      router.refresh();
    });
  };

  const isCompleted = order.production_status === "COMPLETED";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0" disabled={isPending}>
            <span className="sr-only">Abrir menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Ações</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setIsViewOpen(true)}>
            <Eye className="mr-2 h-4 w-4" />
            Ver detalhes
          </DropdownMenuItem>
          {!isCompleted && (
            <DropdownMenuItem onClick={() => setIsProductionOpen(true)}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Concluir produção
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Editar
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDelete} className="text-red-600">
            <Trash className="mr-2 h-4 w-4" />
            Apagar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhes do Pedido</DialogTitle>
          </DialogHeader>
          <OrderViewModal order={order} />
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Pedido</DialogTitle>
          </DialogHeader>
          <OrderForm
            clients={lookup.clients}
            weights={lookup.weights}
            bagTypes={lookup.bagTypes}
            initialData={order}
            onSuccess={() => setIsEditOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={isProductionOpen} onOpenChange={setIsProductionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Concluir Produção</DialogTitle>
          </DialogHeader>
          <ProductionForm
            orderId={order.id}
            onSuccess={() => setIsProductionOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export function createOrderColumns(
  lookup: LookupData,
): ColumnDef<OrderWithDetails>[] {
  return [
    {
      accessorKey: "order_date",
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Data
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) =>
        new Date(row.getValue<string>("order_date")).toLocaleDateString(
          "pt-PT",
        ),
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
    {
      accessorKey: "production_status",
      filterFn: "equalsString",
      header: "Produção",
      cell: ({ row }) => {
        const status =
          row.getValue<"PENDING" | "COMPLETED">("production_status");
        return (
          <Badge
            variant="outline"
            className={
              status === "COMPLETED"
                ? "border-green-500 bg-green-50 text-green-700 font-medium"
                : "border-amber-400 bg-amber-50 text-amber-700 font-medium"
            }
          >
            {status === "COMPLETED" ? "Concluído" : "Pendente"}
          </Badge>
        );
      },
    },
    {
      id: "billing_status",
      accessorFn: (row) => (row.is_billed ? "BILLED" : "NOT_BILLED"),
      filterFn: "equalsString",
      header: "Cobrança",
      cell: ({ row }) => {
        const isBilled = row.original.is_billed;
        return (
          <Badge
            variant="outline"
            className={
              isBilled
                ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                : "border-gray-300 bg-gray-50 text-gray-600 font-medium"
            }
          >
            {isBilled ? "Faturado" : "Em aberto"}
          </Badge>
        );
      },
    },
    {
      accessorKey: "delivery_date",
      header: "Entrega",
      cell: ({ row }) => {
        const date = row.getValue<string | null>("delivery_date");
        return date ? new Date(date).toLocaleDateString("pt-PT") : "—";
      },
    },
    {
      id: "actions",
      cell: ({ row }) => <OrderActions order={row.original} lookup={lookup} />,
    },
  ];
}
