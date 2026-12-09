"use client";

import { useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Trash, ArrowUpDown } from "lucide-react";
import { useConfirm } from "@/components/confirm-provider";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { deleteClient } from "@/actions/clients";

import { Button } from "@/components/ui/button";
import { User } from "lucide-react";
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
import { ClientForm } from "./form";

export type Client = {
  id: string;
  name: string;
  logo_url: string | null;
  created_at: string;
};

// Componente para as ações de cada linha
const ClientActions = ({ client }: { client: Client }) => {
  const router = useRouter();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const confirm = useConfirm();

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Excluir cliente?",
      description: "O cliente sai das listas e do estoque consolidado e vai para a Lixeira. Pedidos antigos continuam com o nome. Dá para restaurar depois.",
      details: [{ label: "Cliente", value: client.name }],
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteClient(client.id);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Cliente enviado para a Lixeira.");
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
            <DialogTitle>Editar Cliente</DialogTitle>
          </DialogHeader>
          <ClientForm
            initialData={{ id: client.id, name: client.name, logo_url: client.logo_url }}
            onSuccess={() => setIsEditModalOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export const columns: ColumnDef<Client>[] = [
  {
    id: "logo",
    header: "",
    cell: ({ row }) => {
      const url = row.original.logo_url;
      if (url) {
        return (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={url}
            alt={row.original.name}
            className="h-8 w-8 rounded-full object-cover border bg-muted"
            onError={(e) => { e.currentTarget.style.display = "none"; }}
          />
        );
      }
      return (
        <div className="h-8 w-8 rounded-full border bg-muted flex items-center justify-center">
          <User className="h-4 w-4 text-muted-foreground" />
        </div>
      );
    },
  },
  {
    accessorKey: "name",
    // Cabeçalho com botão de ordenação (Sorting)
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Nome do Cliente
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Data de Criação
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const date = new Date(row.getValue("created_at"));
      return date.toLocaleDateString("pt-PT");
    },
  },
  {
    id: "actions",
    cell: ({ row }) => <ClientActions client={row.original} />,
  },
];
