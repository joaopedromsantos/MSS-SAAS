"use server";

import { createClient } from "@/lib/supabase/server";
import {
  createOrderSchema,
  updateOrderSchema,
  updateProductionStatusSchema,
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

    // Prepare order data with default values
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

    // Call RPC function to create order with inventory validation
    const { data, error } = await supabase.rpc(
      "create_order_validating_inventory",
      {
        p_client_id: orderData.client_id,
        p_weight_id: orderData.weight_id,
        p_bag_type_id: orderData.bag_type_id,
        p_oic: orderData.oic,
        p_quantity: orderData.quantity,
        p_order_date: orderData.order_date,
        p_delivery_date: orderData.delivery_date,
        p_is_billed: orderData.is_billed,
        p_billed_nf: orderData.billed_nf,
        p_email: orderData.email,
        p_notes: orderData.notes,
        p_artwork_url: orderData.artwork_url,
        p_production_photo_url: orderData.production_photo_url,
        p_production_status: orderData.production_status,
      },
    );

    if (error) {
      return { success: false, error: error.message };
    }

    // If RPC returns the order ID, fetch the full order
    if (data) {
      const { data: orderData, error: fetchError } = await supabase
        .from("orders")
        .select("*")
        .eq("id", data)
        .single();

      if (fetchError) {
        return { success: false, error: fetchError.message };
      }

      revalidatePath("/");
      return { success: true, data: orderData };
    }

    revalidatePath("/");
    return { success: true, data: data as Order };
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
      Pick<Order, "production_status" | "production_photo_url">
    > = {
      production_status: validated.data.production_status,
    };

    // Only include production_photo_url if provided
    if (validated.data.production_photo_url !== undefined) {
      updateData.production_photo_url = validated.data.production_photo_url;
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
