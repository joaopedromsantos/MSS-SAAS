"use server";

import { createClient } from "@/lib/supabase/server";
import { updateBillingStatusSchema } from "@/lib/validations";
import type { Order } from "@/types/database";
import { revalidatePath } from "next/cache";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Update billing status for multiple orders at once
 */
export async function updateBillingStatus(
  input: unknown,
): Promise<ActionResult<Order[]>> {
  try {
    // Validate input
    const validated = updateBillingStatusSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const { order_ids, is_billed, billed_nf } = validated.data;

    const supabase = await createClient();

    // Prepare update data
    const updateData: Partial<
      Pick<Order, "is_billed" | "billed_nf" | "billed_at">
    > = {
      is_billed,
      billed_at: is_billed ? new Date().toISOString() : null,
    };

    // Include billed_nf if provided
    if (billed_nf !== undefined) {
      updateData.billed_nf = billed_nf;
    } else if (!is_billed) {
      updateData.billed_nf = null;
    }

    // Update all orders in the provided IDs
    const { data, error } = await supabase
      .from("orders")
      .update(updateData)
      .in("id", order_ids)
      .select();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Mark orders as billed with invoice number
 */
export async function markOrdersAsBilled(
  orderIds: string[],
  invoiceNumber: string,
): Promise<ActionResult<Order[]>> {
  try {
    if (orderIds.length === 0) {
      return { success: false, error: "At least one order ID is required" };
    }
    if (!invoiceNumber.trim()) {
      return { success: false, error: "Número da NF é obrigatório" };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .update({
        is_billed: true,
        billed_nf: invoiceNumber.trim(),
        billed_at: new Date().toISOString(),
      })
      .in("id", orderIds)
      .select();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Mark orders as unbilled (remove billed status)
 */
export async function markOrdersAsUnbilled(
  orderIds: string[],
): Promise<ActionResult<Order[]>> {
  try {
    if (orderIds.length === 0) {
      return { success: false, error: "At least one order ID is required" };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .update({
        is_billed: false,
        billed_nf: null,
        billed_at: null,
      })
      .in("id", orderIds)
      .select();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Get all unbilled orders
 */
export async function getUnbilledOrders(): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("is_billed", false)
      .order("order_date", { ascending: false });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Get all billed orders
 */
export async function getBilledOrders(): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("is_billed", true)
      .order("order_date", { ascending: false });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Get financial summary statistics
 */
export async function getFinancialSummary(): Promise<
  ActionResult<{
    total_orders: number;
    billed_orders: number;
    unbilled_orders: number;
    total_quantity_billed: number;
    total_quantity_unbilled: number;
  }>
> {
  try {
    const supabase = await createClient();

    // Get all orders
    const { data: allOrders, error: allError } = await supabase
      .from("orders")
      .select("quantity, is_billed");

    if (allError) {
      return { success: false, error: allError.message };
    }

    const orders = allOrders || [];
    const billedOrders = orders.filter((o) => o.is_billed);
    const unbilledOrders = orders.filter((o) => !o.is_billed);

    const summary = {
      total_orders: orders.length,
      billed_orders: billedOrders.length,
      unbilled_orders: unbilledOrders.length,
      total_quantity_billed: billedOrders.reduce(
        (sum, o) => sum + o.quantity,
        0,
      ),
      total_quantity_unbilled: unbilledOrders.reduce(
        (sum, o) => sum + o.quantity,
        0,
      ),
    };

    return { success: true, data: summary };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}
