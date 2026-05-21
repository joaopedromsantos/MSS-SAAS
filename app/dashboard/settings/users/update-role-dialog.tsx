"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLE_LABELS } from "@/lib/auth/can";
import { updateUserRole, type UserRow } from "@/actions/users";
import type { RoleType } from "@/types/database";

interface UpdateRoleDialogProps {
  user: UserRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UpdateRoleDialog({
  user,
  open,
  onOpenChange,
}: UpdateRoleDialogProps) {
  const router = useRouter();
  const [role, setRole] = useState<RoleType>(user.role);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = () => {
    if (role === user.role) {
      onOpenChange(false);
      return;
    }
    startTransition(async () => {
      const result = await updateUserRole(user.id, role);
      if (!result.success) {
        toast.error(result.error ?? "Falha ao atualizar role.");
        return;
      }
      toast.success("Role atualizada com sucesso.");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Alterar permissão</DialogTitle>
          <DialogDescription>
            {user.email ?? user.name ?? user.id}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <label className="text-sm font-medium">Role</label>
          <Select
            value={role}
            onValueChange={(v) => setRole(v as RoleType)}
            disabled={isPending}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DEV">{ROLE_LABELS.DEV}</SelectItem>
              <SelectItem value="ADMIN">{ROLE_LABELS.ADMIN}</SelectItem>
              <SelectItem value="MANAGER">{ROLE_LABELS.MANAGER}</SelectItem>
              <SelectItem value="USER">{ROLE_LABELS.USER}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            <strong>Dev</strong> tem acesso a tudo, inclusive logs (único role com acesso).{" "}
            <strong>Administrador</strong> tem acesso a tudo exceto logs.{" "}
            <strong>Gerente</strong> opera pedidos, estoque e financeiro.{" "}
            <strong>Produção</strong> só conclui pedidos e marca entregas.
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
