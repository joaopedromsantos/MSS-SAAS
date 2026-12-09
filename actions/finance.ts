"use server";

import { createClient } from "@/lib/supabase/server";
import { updateBillingStatusSchema } from "@/lib/validations";
import type { Order } from "@/types/database";
import { revalidatePath } from "next/cache";
import { log } from "@/lib/audit/log";
import { gate } from "@/lib/auth/require-role";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export async function updateBillingStatus(input: unknown): Promise<ActionResult<Order[]>> {
  const denied = await gate("finance.manage");
  if (denied) return denied;

  const validated = updateBillingStatusSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  const { order_ids, is_billed, billed_nf } = validated.data;

  try {
    const supabase = await createClient();

    const updateData: Partial<Pick<Order, "is_billed" | "billed_nf" | "billed_at">> = {
      is_billed,
      billed_at: is_billed ? new Date().toISOString() : null,
    };
    if (billed_nf !== undefined) updateData.billed_nf = billed_nf;
    else if (!is_billed) updateData.billed_nf = null;

    const { data, error } = await supabase.from("orders").update(updateData).in("id", order_ids).select();

    if (error) {
      void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: error.message, order_ids, is_billed } });
      return { success: false, error: error.message };
    }

    const oic = (data || []).map((o) => o.oic).filter(Boolean).join(", ") || null;
    void log({
      action: "UPDATE",
      entity: "billing",
      metadata: { after: { oic }, order_ids, is_billed, billed_nf: billed_nf ?? null, count: order_ids.length },
    });
    revalidatePath("/dashboard/financeiro");
    return { success: true, data: data || [] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: msg, order_ids } });
    return { success: false, error: msg };
  }
}

export async function markOrdersAsBilled(orderIds: string[], billedAt?: string): Promise<ActionResult<Order[]>> {
  const denied = await gate("finance.manage");
  if (denied) return denied;

  if (orderIds.length === 0) {
    void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: "Selecione ao menos um pedido." } });
    return { success: false, error: "Selecione ao menos um pedido." };
  }

  try {
    const supabase = await createClient();

    // Validações no servidor: não confiar só na checagem da tela.
    const { data: targets, error: fetchError } = await supabase
      .from("orders")
      .select("id, client_id, production_status, is_billed, deleted_at")
      .in("id", orderIds);
    if (fetchError) return { success: false, error: fetchError.message };
    if (!targets || targets.length !== orderIds.length) {
      return { success: false, error: "Um ou mais pedidos não foram encontrados." };
    }
    if (new Set(targets.map((o) => o.client_id)).size > 1) {
      return { success: false, error: "Selecione apenas pedidos da mesma empresa." };
    }
    if (targets.some((o) => o.deleted_at)) {
      return { success: false, error: "Há pedidos excluídos na seleção." };
    }
    if (targets.some((o) => o.production_status !== "COMPLETED")) {
      return { success: false, error: "Só é possível cobrar pedidos com produção concluída." };
    }
    if (targets.some((o) => o.is_billed)) {
      return { success: false, error: "Há pedidos que já foram cobrados." };
    }

    const { data, error } = await supabase
      .from("orders")
      .update({ is_billed: true, billed_nf: null, billed_at: billedAt ?? new Date().toISOString() })
      .in("id", orderIds)
      .select();

    if (error) {
      void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: error.message, order_ids: orderIds } });
      return { success: false, error: error.message };
    }

    const oic = (data || []).map((o) => o.oic).filter(Boolean).join(", ") || null;
    void log({ action: "UPDATE", entity: "billing", metadata: { after: { oic }, order_ids: orderIds, is_billed: true, count: orderIds.length } });
    revalidatePath("/dashboard/financeiro");
    return { success: true, data: data || [] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: msg, order_ids: orderIds } });
    return { success: false, error: msg };
  }
}

export async function markOrdersAsUnbilled(orderIds: string[]): Promise<ActionResult<Order[]>> {
  const denied = await gate("finance.manage");
  if (denied) return denied;

  if (orderIds.length === 0) {
    void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: "Selecione ao menos um pedido." } });
    return { success: false, error: "Selecione ao menos um pedido." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .update({ is_billed: false, billed_nf: null, billed_at: null })
      .in("id", orderIds)
      .select();

    if (error) {
      void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: error.message, order_ids: orderIds } });
      return { success: false, error: error.message };
    }

    const oic = (data || []).map((o) => o.oic).filter(Boolean).join(", ") || null;
    void log({ action: "UPDATE", entity: "billing", metadata: { after: { oic }, order_ids: orderIds, is_billed: false, count: orderIds.length } });
    revalidatePath("/dashboard/financeiro");
    return { success: true, data: data || [] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "billing", status: "FAILED", metadata: { error: msg, order_ids: orderIds } });
    return { success: false, error: msg };
  }
}

export async function getUnbilledOrders(): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("orders").select("*").is("deleted_at", null).eq("is_billed", false).order("order_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getBilledOrders(): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("orders").select("*").is("deleted_at", null).eq("is_billed", true).order("order_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getFinancialSummary(): Promise<ActionResult<{
  total_orders: number;
  billed_orders: number;
  unbilled_orders: number;
  total_quantity_billed: number;
  total_quantity_unbilled: number;
}>> {
  try {
    const supabase = await createClient();
    const { data: allOrders, error: allError } = await supabase.from("orders").select("quantity, is_billed").is("deleted_at", null);
    if (allError) return { success: false, error: allError.message };

    const orders = allOrders || [];
    const billedOrders = orders.filter((o) => o.is_billed);
    const unbilledOrders = orders.filter((o) => !o.is_billed);

    return {
      success: true,
      data: {
        total_orders: orders.length,
        billed_orders: billedOrders.length,
        unbilled_orders: unbilledOrders.length,
        total_quantity_billed: billedOrders.reduce((sum, o) => sum + o.quantity, 0),
        total_quantity_unbilled: unbilledOrders.reduce((sum, o) => sum + o.quantity, 0),
      },
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}
