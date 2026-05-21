"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, MoreHorizontal, ShieldAlert, UserCog } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "@/lib/auth/can";
import { cn } from "@/lib/utils";
import type { UserRow } from "@/actions/users";
import { UpdateRoleDialog } from "./update-role-dialog";

const roleStyles: Record<UserRow["role"], string> = {
  ADMIN:
    "border-rose-400/60 text-rose-700 bg-rose-100/80 dark:border-rose-700/60 dark:text-rose-300 dark:bg-rose-950/40",
  MANAGER:
    "border-amber-400/60 text-amber-700 bg-amber-100/80 dark:border-amber-700/60 dark:text-amber-300 dark:bg-amber-950/40",
  USER:
    "border-sky-400/60 text-sky-700 bg-sky-100/80 dark:border-sky-700/60 dark:text-sky-300 dark:bg-sky-950/40",
  DEV:
    "border-violet-400/60 text-violet-700 bg-violet-100/80 dark:border-violet-700/60 dark:text-violet-300 dark:bg-violet-950/40",
};

function RoleBadge({ role }: { role: UserRow["role"] }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium",
        roleStyles[role],
      )}
    >
      {role === "ADMIN" && <ShieldAlert className="h-3 w-3" />}
      {ROLE_LABELS[role]}
    </span>
  );
}

function UserActions({ user }: { user: UserRow }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">Abrir menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Ações</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setOpen(true)}>
            <UserCog className="mr-2 h-4 w-4" /> Alterar permissão
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <UpdateRoleDialog user={user} open={open} onOpenChange={setOpen} />
    </>
  );
}

export const columns: ColumnDef<UserRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Nome
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => row.original.name ?? "—",
  },
  {
    accessorKey: "email",
    header: "Email",
    cell: ({ row }) => row.original.email ?? "—",
  },
  {
    accessorKey: "role",
    header: "Permissão",
    cell: ({ row }) => <RoleBadge role={row.original.role} />,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-4"
      >
        Criado em
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) =>
      format(new Date(row.original.created_at), "dd/MM/yyyy", {
        locale: ptBR,
      }),
  },
  {
    id: "actions",
    cell: ({ row }) => <UserActions user={row.original} />,
  },
];
