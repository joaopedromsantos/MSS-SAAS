"use client";

import { createContext, useContext, useEffect, useState, useTransition } from "react";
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
import { Label } from "@/components/ui/label";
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

/** Papel de quem está logado — define quais opções podem ser atribuídas. */
const ViewerRoleContext = createContext<RoleType>("USER");

export function ViewerRoleProvider({
  role,
  children,
}: {
  role: RoleType;
  children: React.ReactNode;
}) {
  return (
    <ViewerRoleContext.Provider value={role}>{children}</ViewerRoleContext.Provider>
  );
}

const ROLE_DESCRIPTIONS: Record<RoleType, string> = {
  DEV: "Acesso total, inclusive logs do sistema.",
  ADMIN: "Acesso a tudo, exceto logs. Gerencia usuários e cadastros.",
  MANAGER: "Opera pedidos, estoque e financeiro.",
  USER: "Conclui produção, adiciona fotos e marca entregas.",
};

const ROLE_ORDER: RoleType[] = ["DEV", "ADMIN", "MANAGER", "USER"];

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
  const viewerRole = useContext(ViewerRoleContext);
  const [role, setRole] = useState<RoleType>(user.role);
  const [isPending, startTransition] = useTransition();

  // Sempre reabre mostrando a permissão atual do usuário.
  useEffect(() => {
    if (open) setRole(user.role);
  }, [open, user.role]);

  const viewerIsDev = viewerRole === "DEV";
  const targetIsDev = user.role === "DEV";
  const options = ROLE_ORDER.filter((r) => r !== "DEV" || viewerIsDev);
  const locked = targetIsDev && !viewerIsDev;
  const unchanged = role === user.role;

  const handleSubmit = () => {
    if (unchanged) {
      onOpenChange(false);
      return;
    }
    startTransition(async () => {
      const result = await updateUserRole(user.id, role);
      if (!result.success) {
        toast.error(result.error ?? "Falha ao atualizar a permissão.");
        return;
      }
      toast.success(`Permissão alterada para ${ROLE_LABELS[role]}.`);
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Alterar permissão</DialogTitle>
          <DialogDescription>
            {user.name ? `${user.name} · ` : ""}
            {user.email ?? user.id}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Label htmlFor={`role-${user.id}`}>Permissão</Label>
          {locked ? (
            <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              Este usuário é <strong>{ROLE_LABELS.DEV}</strong>. Só outro Dev
              pode alterar essa permissão.
            </p>
          ) : (
            <Select
              value={role}
              onValueChange={(v) => setRole(v as RoleType)}
              disabled={isPending}
            >
              <SelectTrigger id={`role-${user.id}`} className="w-full">
                <SelectValue placeholder="Selecione a permissão">
                  {ROLE_LABELS[role]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {options.map((r) => (
                  <SelectItem key={r} value={r} className="py-2">
                    <div className="flex flex-col items-start gap-0.5">
                      <span className="font-medium">{ROLE_LABELS[r]}</span>
                      <span className="text-xs text-muted-foreground">
                        {ROLE_DESCRIPTIONS[r]}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isPending || unchanged || locked}
          >
            {isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
