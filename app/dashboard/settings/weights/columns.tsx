"use client";

import { useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Trash, ArrowUpDown } from "lucide-react";
import { useConfirm } from "@/components/confirm-provider";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { deleteWeight } from "@/actions/settings";

import { Button } from "@/components/ui/button";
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
import { WeightForm } from "./form";

export type Weight = {
  id: string;
  name: string | number;
  created_at: string;
};

const WeightActions = ({ weight }: { weight: Weight }) => {
  const router = useRouter();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const confirm = useConfirm();

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Excluir peso?",
      description: "O peso sai das listas e vai para a Lixeira. Pedidos antigos continuam mostrando o nome. Dá para restaurar depois.",
      details: [{ label: "Peso", value: String(weight.name) }],
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteWeight(weight.id);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Peso enviado para a Lixeira.");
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
          <DropdownMenuItem onClick={() => setIsEditModalOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" /> Editar
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDelete} variant="destructive">
            <Trash className="mr-2 h-4 w-4" /> Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Peso</DialogTitle>
          </DialogHeader>
          <WeightForm
            initialData={{ id: weight.id, name: String(weight.name) }}
            onSuccess={() => setIsEditModalOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export const columns: ColumnDef<Weight>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Peso (kg)
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => `${row.original.name} kg`,
  },
  {
    id: "actions",
    cell: ({ row }) => <WeightActions weight={row.original} />,
  },
];
