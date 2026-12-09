"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArchiveRestore, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/confirm-provider";
import { restoreFromTrash } from "@/actions/trash";
import { cn } from "@/lib/utils";
import type { SoftDeleteTable } from "@/lib/soft-delete";

export type TrashItem = {
  id: string;
  table: SoftDeleteTable;
  title: string;
  subtitle: string;
  deletedAt: string;
  deletedBy: string;
};

const TABS: { key: SoftDeleteTable; label: string }[] = [
  { key: "orders", label: "Pedidos" },
  { key: "clients", label: "Clientes" },
  { key: "weights", label: "Pesos" },
  { key: "bag_types", label: "Tipos de Saca" },
  { key: "inventory_movements", label: "Movimentações" },
];

export function TrashTabs({ items }: { items: TrashItem[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [tab, setTab] = useState<SoftDeleteTable>("orders");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const counts = useMemo(() => {
    const c = new Map<SoftDeleteTable, number>();
    for (const i of items) c.set(i.table, (c.get(i.table) ?? 0) + 1);
    return c;
  }, [items]);

  const visible = items.filter((i) => i.table === tab);

  const handleRestore = async (item: TrashItem) => {
    const ok = await confirm({
      title: "Restaurar item?",
      description: "O item volta para as listas do sistema como estava antes.",
      details: [
        { label: "Item", value: item.title },
        { label: "Excluído em", value: new Date(item.deletedAt).toLocaleString("pt-BR") },
      ],
      confirmLabel: "Restaurar",
      variant: "default",
    });
    if (!ok) return;
    setPendingId(item.id);
    startTransition(async () => {
      const result = await restoreFromTrash(item.table, item.id);
      setPendingId(null);
      if (!result.success) {
        toast.error(result.error ?? "Não foi possível restaurar.");
        return;
      }
      toast.success("Item restaurado.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "px-3 py-2 text-sm -mb-px border-b-2 transition",
              tab === t.key
                ? "border-foreground font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}{" "}
            <span className="text-xs text-muted-foreground">
              ({counts.get(t.key) ?? 0})
            </span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-md border bg-card py-12 text-sm text-muted-foreground">
          <Trash2 className="h-6 w-6" />
          Nada aqui.
        </div>
      ) : (
        <ul className="divide-y rounded-md border bg-card">
          {visible.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.subtitle}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Excluído em {new Date(item.deletedAt).toLocaleString("pt-BR")} por{" "}
                  {item.deletedBy}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={pendingId === item.id}
                onClick={() => handleRestore(item)}
              >
                <ArchiveRestore className="mr-2 h-4 w-4" />
                {pendingId === item.id ? "Restaurando..." : "Restaurar"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
