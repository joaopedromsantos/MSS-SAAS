"use server";

import { createClient } from "@/lib/supabase/server";
import { gate } from "@/lib/auth/require-role";

export interface ClientBagCount {
  client_id: string;
  name: string;
  logo_url: string | null;
  total_bags: number;
}

export interface DashboardMetrics {
  sacarias_no_mes: number;
  entregas_hoje: number;
  top_cliente: { name: string; logo_url: string | null; total_bags: number } | null;
  media_diaria_semana: number;
  tipos: { name: string; quantity: number }[];
  pesos: { name: string; quantity: number }[];
  sacarias_por_cliente: ClientBagCount[];
}

type ActionResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function getDashboardMetrics(): Promise<
  ActionResult<DashboardMetrics>
> {
  const denied = await gate("orders.create");
  if (denied) return { success: false, error: "Sem permissão" };

  try {
    const supabase = await createClient();

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 86_400_000 - 1);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);

    const [ordersMonthRes, entregasHojeRes, weeklyRes] = await Promise.all([
      supabase
        .from("orders")
        .select(
          "client_id, bag_type_id, weight_id, quantity, client:clients(name, logo_url), bag_type:bag_types(name), weight:weights(name)",
        )
        .is("deleted_at", null)
        .gte("order_date", monthStart.toISOString()),
      supabase
        .from("orders")
        .select("id")
        .is("deleted_at", null)
        .gte("delivery_date", todayStart.toISOString())
        .lte("delivery_date", todayEnd.toISOString())
        .is("delivered_at", null),
      supabase
        .from("orders")
        .select("quantity")
        .is("deleted_at", null)
        .gte("production_completed_at", sevenDaysAgo.toISOString())
        .not("production_completed_at", "is", null),
    ]);

    if (ordersMonthRes.error) throw new Error(ordersMonthRes.error.message);
    if (entregasHojeRes.error) throw new Error(entregasHojeRes.error.message);
    if (weeklyRes.error) throw new Error(weeklyRes.error.message);

    const ordersMonth = ordersMonthRes.data ?? [];

    // Total sacarias no mês (sum quantity)
    const sacarias_no_mes = ordersMonth.reduce((acc, o) => acc + o.quantity, 0);

    // Top cliente do mês por SACARIAS (não pedidos)
    const clientMap: Record<string, { name: string; logo_url: string | null; total_bags: number }> = {};
    for (const o of ordersMonth) {
      const clientJoin = o.client as unknown as { name: string; logo_url: string | null } | null;
      const name = clientJoin?.name ?? o.client_id;
      const logo_url = clientJoin?.logo_url ?? null;
      if (!clientMap[o.client_id]) clientMap[o.client_id] = { name, logo_url, total_bags: 0 };
      clientMap[o.client_id].total_bags += o.quantity;
    }
    const top_cliente =
      Object.values(clientMap).sort((a, b) => b.total_bags - a.total_bags)[0] ?? null;

    // Sacarias por cliente (top 10 para o gráfico de barras)
    const sacarias_por_cliente: ClientBagCount[] = Object.entries(clientMap)
      .map(([client_id, v]) => ({ client_id, ...v }))
      .sort((a, b) => b.total_bags - a.total_bags)
      .slice(0, 10);

    // Distribuição tipo de sacaria (sum quantity)
    const tipoMap: Record<string, { name: string; quantity: number }> = {};
    for (const o of ordersMonth) {
      const bagTypeJoin = o.bag_type as unknown as { name: string } | null;
      const name = bagTypeJoin?.name ?? o.bag_type_id;
      if (!tipoMap[o.bag_type_id]) tipoMap[o.bag_type_id] = { name, quantity: 0 };
      tipoMap[o.bag_type_id].quantity += o.quantity;
    }

    // Distribuição peso (sum quantity)
    const pesoMap: Record<string, { name: string; quantity: number }> = {};
    for (const o of ordersMonth) {
      const weightJoin = o.weight as unknown as { name: string } | null;
      const name = weightJoin?.name ?? o.weight_id;
      if (!pesoMap[o.weight_id]) pesoMap[o.weight_id] = { name, quantity: 0 };
      pesoMap[o.weight_id].quantity += o.quantity;
    }

    // Média diária semanal (÷ 5 dias úteis)
    const totalWeekly = (weeklyRes.data ?? []).reduce(
      (acc, o) => acc + o.quantity,
      0,
    );
    const media_diaria_semana = Math.round(totalWeekly / 5);

    return {
      success: true,
      data: {
        sacarias_no_mes,
        entregas_hoje: entregasHojeRes.data?.length ?? 0,
        top_cliente,
        media_diaria_semana,
        tipos: Object.values(tipoMap).sort((a, b) => b.quantity - a.quantity),
        pesos: Object.values(pesoMap).sort((a, b) => b.quantity - a.quantity),
        sacarias_por_cliente,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erro ao buscar métricas",
    };
  }
}
