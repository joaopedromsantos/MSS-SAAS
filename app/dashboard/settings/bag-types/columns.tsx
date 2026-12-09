"use client";

import { useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Trash, ArrowUpDown } from "lucide-react";
import { useConfirm } from "@/components/confirm-provider";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { deleteBagType } from "@/actions/settings";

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
import { BagTypeForm } from "./form";

export type BagType = {
  id: string;
  name: string;
  created_at: string;
};

const BagTypeActions = ({ bagType }: { bagType: BagType }) => {
  const router = useRouter();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const confirm = useConfirm();

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Excluir tipo de saca?",
      description: "O tipo sai das listas e vai para a Lixeira. Pedidos antigos continuam mostrando o nome. Dá para restaurar depois.",
      details: [{ label: "Tipo de saca", value: bagType.name }],
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteBagType(bagType.id);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Tipo de saca enviado para a Lixeira.");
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
            <DialogTitle>Editar Tipo de Saca</DialogTitle>
          </DialogHeader>
          <BagTypeForm
            initialData={{ id: bagType.id, name: bagType.name }}
            onSuccess={() => setIsEditModalOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export const columns: ColumnDef<BagType>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Nome
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => <BagTypeActions bagType={row.original} />,
  },
];
