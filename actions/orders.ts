"use server";

import { createClient } from "@/lib/supabase/server";
import {
  createOrderSchema,
  updateOrderSchema,
  updateProductionStatusSchema,
  updateDeliveryStatusSchema,
} from "@/lib/validations";
import type { Order } from "@/types/database";
import { revalidatePath } from "next/cache";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type OrderWithDetails = Order & {
  client: { id: string; name: string };
  weight: { id: string; name: string };
  bag_type: { id: string; name: string };
};

/**
 * Get all orders
 */
export async function getOrders(): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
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
 * Get orders with related data (clients, weights, bag types)
 */
export async function getOrdersWithDetails(): Promise<
  ActionResult<OrderWithDetails[]>
> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        *,
        client:clients(id, name),
        weight:weights(id, name),
        bag_type:bag_types(id, name)
      `,
      )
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
 * Get a single order by ID
 */
export async function getOrderById(id: string): Promise<ActionResult<Order>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Create a new order using RPC function to validate inventory
 */
export async function createOrder(
  input: unknown,
): Promise<ActionResult<Order>> {
  try {
    // Validate input
    const validated = createOrderSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createClient();

    const orderData = {
      client_id: validated.data.client_id,
      weight_id: validated.data.weight_id,
      bag_type_id: validated.data.bag_type_id,
      oic: validated.data.oic || null,
      quantity: validated.data.quantity,
      order_date: validated.data.order_date || new Date().toISOString(),
      delivery_date: validated.data.delivery_date || null,
      is_billed: validated.data.is_billed ?? false,
      billed_nf: validated.data.billed_nf || null,
      email: validated.data.email || null,
      notes: validated.data.notes || null,
      artwork_url: validated.data.artwork_url || null,
      production_photo_url: validated.data.production_photo_url || null,
      production_status: validated.data.production_status || "PENDING",
    };

    const { data, error } = await supabase
      .from("orders")
      .insert(orderData)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Update an existing order
 */
export async function updateOrder(
  id: string,
  input: unknown,
): Promise<ActionResult<Order>> {
  try {
    // Validate input
    const validated = updateOrderSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .update(validated.data)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Update production status (PENDING to COMPLETED) and optionally save production photo URL
 */
export async function updateProductionStatus(
  id: string,
  input: unknown,
): Promise<ActionResult<Order>> {
  try {
    // Validate input
    const validated = updateProductionStatusSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createClient();

    // Prepare update data
    const updateData: Partial<
      Pick<
        Order,
        | "production_status"
        | "production_photo_url"
        | "production_completed_at"
      >
    > = {
      production_status: validated.data.production_status,
    };

    // Only include production_photo_url if provided
    if (validated.data.production_photo_url !== undefined) {
      updateData.production_photo_url = validated.data.production_photo_url;
    }

    if (validated.data.production_completed_at !== undefined) {
      updateData.production_completed_at =
        validated.data.production_completed_at;
    } else if (validated.data.production_status === "COMPLETED") {
      updateData.production_completed_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Delete an order
 */
export async function deleteOrder(id: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.from("orders").delete().eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Get orders by production status
 */
export async function getOrdersByProductionStatus(
  status: "PENDING" | "COMPLETED",
): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("production_status", status)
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
 * Mark an order as delivered (or revert delivery)
 */
export async function markAsDelivered(
  id: string,
  input?: unknown,
): Promise<ActionResult<Order>> {
  try {
    const validated = updateDeliveryStatusSchema.safeParse(input ?? {});
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createClient();

    const deliveredAt =
      validated.data.delivered_at === null
        ? null
        : validated.data.delivered_at ?? new Date().toISOString();

    const { data, error } = await supabase
      .from("orders")
      .update({ delivered_at: deliveredAt })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Get orders by billing status
 */
export async function getOrdersByBillingStatus(
  isBilled: boolean,
): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("is_billed", isBilled)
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
