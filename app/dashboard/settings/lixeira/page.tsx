import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireCapability, isAuthError } from "@/lib/auth/require-role";
import { TrashTabs, type TrashItem } from "./trash-tabs";

type Named = { name: string } | null;

function fmtQty(n: number | null | undefined) {
  return (n ?? 0).toLocaleString("pt-BR");
}

export default async function LixeiraPage() {
  try {
    await requireCapability("settings.manage");
  } catch (err) {
    if (isAuthError(err)) redirect("/forbidden");
    throw err;
  }

  const supabase = await createClient();
  const [ordersRes, clientsRes, weightsRes, bagTypesRes, movementsRes] =
    await Promise.all([
      supabase
        .from("orders")
        .select(
          "id, oic, quantity, order_date, deleted_at, deleted_by, client:clients(name), weight:weights(name), bag_type:bag_types(name)",
        )
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
      supabase
        .from("clients")
        .select("id, name, deleted_at, deleted_by")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
      supabase
        .from("weights")
        .select("id, name, deleted_at, deleted_by")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
      supabase
        .from("bag_types")
        .select("id, name, deleted_at, deleted_by")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
      supabase
        .from("inventory_movements")
        .select(
          "id, type, quantity, movement_date, deleted_at, deleted_by, client:clients(name), weight:weights(name), bag_type:bag_types(name)",
        )
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
    ]);

  type Row = Record<string, unknown> & {
    id: string;
    deleted_at: string;
    deleted_by: string | null;
  };
  const orders = (ordersRes.data ?? []) as Row[];
  const clients = (clientsRes.data ?? []) as Row[];
  const weights = (weightsRes.data ?? []) as Row[];
  const bagTypes = (bagTypesRes.data ?? []) as Row[];
  const movements = (movementsRes.data ?? []) as Row[];

  // Quem excluiu
  const userIds = Array.from(
    new Set(
      [...orders, ...clients, ...weights, ...bagTypes, ...movements]
        .map((r) => r.deleted_by)
        .filter((v): v is string => Boolean(v)),
    ),
  );
  const names = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name, email")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      names.set(p.id, p.name ?? p.email ?? "—");
    }
  }

  const base = (r: Row) => ({
    id: r.id,
    deletedAt: r.deleted_at,
    deletedBy: r.deleted_by ? (names.get(r.deleted_by) ?? "—") : "—",
  });

  const items: TrashItem[] = [
    ...orders.map((r) => ({
      ...base(r),
      table: "orders" as const,
      title: `${(r.client as Named)?.name ?? "—"}${r.oic ? ` · OIC ${r.oic}` : ""}`,
      subtitle: `${(r.bag_type as Named)?.name ?? "—"} ${(r.weight as Named)?.name ?? "—"} kg · ${fmtQty(r.quantity as number)} un. · pedido de ${new Date(r.order_date as string).toLocaleDateString("pt-BR")}`,
    })),
    ...clients.map((r) => ({
      ...base(r),
      table: "clients" as const,
      title: String(r.name),
      subtitle: "Cliente",
    })),
    ...weights.map((r) => ({
      ...base(r),
      table: "weights" as const,
      title: `${String(r.name)} kg`,
      subtitle: "Peso",
    })),
    ...bagTypes.map((r) => ({
      ...base(r),
      table: "bag_types" as const,
      title: String(r.name),
      subtitle: "Tipo de saca",
    })),
    ...movements.map((r) => ({
      ...base(r),
      table: "inventory_movements" as const,
      title: `${r.type === "IN" ? "Entrada" : "Saída"} · ${(r.client as Named)?.name ?? "—"}`,
      subtitle: `${(r.bag_type as Named)?.name ?? "—"} ${(r.weight as Named)?.name ?? "—"} kg · ${fmtQty(r.quantity as number)} un. · ${new Date(r.movement_date as string).toLocaleDateString("pt-BR")}`,
    })),
  ];

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Lixeira</h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Itens excluídos ficam aqui e podem ser restaurados a qualquer momento.
        </p>
      </div>
      <TrashTabs items={items} />
    </div>
  );
}
