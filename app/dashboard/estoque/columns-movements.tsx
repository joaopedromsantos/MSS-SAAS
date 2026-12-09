"use client";

import { useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Eye, MoreHorizontal, Pencil, Trash, ArrowUpDown } from "lucide-react";
import { useConfirm } from "@/components/confirm-provider";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { deleteInventoryMovement } from "@/actions/inventory";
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
import { MovementForm } from "./movement-form";

export type MovementWithDetails = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  type: "IN" | "OUT";
  quantity: number;
  invoice: string | null;
  observations: string | null;
  movement_date: string;
  client: { id: string; name: string } | null;
  weight: { id: string; name: string } | null;
  bag_type: { id: string; name: string } | null;
};

export type LookupData = {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
};

function MovementViewModal({ movement }: { movement: MovementWithDetails }) {
  const type = movement.type;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
      <div>
        <dt className="text-muted-foreground text-xs">Data</dt>
        <dd className="font-medium">
          {new Date(movement.movement_date).toLocaleDateString("pt-BR")}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Tipo</dt>
        <dd>
          <Badge
            variant="outline"
            className={
              type === "IN"
                ? "border-green-500 bg-green-50 text-green-700 font-medium"
                : "border-red-400 bg-red-50 text-red-700 font-medium"
            }
          >
            {type === "IN" ? "Entrada" : "Saída"}
          </Badge>
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Cliente</dt>
        <dd className="font-medium">{movement.client?.name ?? "—"}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Quantidade</dt>
        <dd className="font-medium">
          {(movement.quantity ?? 0).toLocaleString("pt-BR")}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Peso (kg)</dt>
        <dd className="font-medium">{movement.weight?.name ?? "—"}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">Tipo de Saca</dt>
        <dd className="font-medium">{movement.bag_type?.name ?? "—"}</dd>
      </div>
      <div className="col-span-2">
        <dt className="text-muted-foreground text-xs">NF</dt>
        <dd className="font-medium">{movement.invoice ?? "—"}</dd>
      </div>
      {movement.observations && (
        <div className="col-span-2">
          <dt className="text-muted-foreground text-xs">Observação</dt>
          <dd className="font-medium">{movement.observations}</dd>
        </div>
      )}
    </dl>
  );
}

const MovementActions = ({
  movement,
  lookup,
}: {
  movement: MovementWithDetails;
  lookup: LookupData;
}) => {
  const router = useRouter();
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const confirm = useConfirm();

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Excluir movimentação?",
      description:
        "A movimentação vai para a Lixeira e deixa de contar no estoque consolidado. Dá para restaurar depois.",
      details: [
        { label: "Tipo", value: movement.type === "IN" ? "Entrada" : "Saída" },
        { label: "Cliente", value: movement.client?.name ?? "—" },
        { label: "Quantidade", value: (movement.quantity ?? 0).toLocaleString("pt-BR") },
        { label: "Data", value: new Date(movement.movement_date).toLocaleDateString("pt-BR") },
      ],
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteInventoryMovement(movement.id);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Movimentação enviada para a Lixeira.");
      router.refresh();
    });
  };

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
          <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Editar
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDelete} variant="destructive">
            <Trash className="mr-2 h-4 w-4" />
            Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Detalhes da Movimentação</DialogTitle>
          </DialogHeader>
          <MovementViewModal movement={movement} />
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Movimentação</DialogTitle>
          </DialogHeader>
          <MovementForm
            clients={lookup.clients}
            weights={lookup.weights}
            bagTypes={lookup.bagTypes}
            initialData={{
              id: movement.id,
              client_id: movement.client_id,
              weight_id: movement.weight_id,
              bag_type_id: movement.bag_type_id,
              type: movement.type,
              quantity: movement.quantity,
              invoice: movement.invoice,
              observations: movement.observations,
              movement_date: movement.movement_date,
            }}
            onSuccess={() => setIsEditOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export function createMovementColumns(
  lookup: LookupData,
): ColumnDef<MovementWithDetails>[] {
  return [
    {
      accessorKey: "movement_date",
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
        new Date(row.getValue<string>("movement_date")).toLocaleDateString(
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
      accessorKey: "type",
      filterFn: "equalsString",
      header: "Tipo",
      cell: ({ row }) => {
        const type = row.getValue<"IN" | "OUT">("type");
        return (
          <Badge
            variant="outline"
            className={
              type === "IN"
                ? "border-green-500 bg-green-50 text-green-700 font-medium"
                : "border-red-400 bg-red-50 text-red-700 font-medium"
            }
          >
            {type === "IN" ? "Entrada" : "Saída"}
          </Badge>
        );
      },
    },
    {
      accessorKey: "quantity",
      header: "Quantidade",
      cell: ({ row }) =>
        (row.getValue<number>("quantity") ?? 0).toLocaleString("pt-BR"),
    },
    {
      accessorKey: "invoice",
      header: "NF",
      cell: ({ row }) => row.getValue<string | null>("invoice") || "—",
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <MovementActions movement={row.original} lookup={lookup} />
      ),
    },
  ];
}
