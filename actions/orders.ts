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
import { log } from "@/lib/audit/log";
import { gate } from "@/lib/auth/require-role";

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

export async function getOrders(): Promise<ActionResult<Order[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("order_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

export async function getOrdersWithDetails(): Promise<
  ActionResult<OrderWithDetails[]>
> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select(
        `*, client:clients(id, name), weight:weights(id, name), bag_type:bag_types(id, name)`,
      )
      .order("order_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

export async function getOrderById(id: string): Promise<ActionResult<Order>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

export async function createOrder(
  input: unknown,
): Promise<ActionResult<Order>> {
  const denied = await gate("orders.create");
  if (denied) return denied;

  const validated = createOrderSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues
      .map((e: { message: string }) => e.message)
      .join(", ");
    void log({
      action: "CREATE",
      entity: "orders",
      status: "FAILED",
      metadata: { error, input },
    });
    return { success: false, error };
  }

  try {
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
      artwork_urls: validated.data.artwork_urls ?? [],
      production_photo_urls: validated.data.production_photo_urls ?? [],
      production_status: validated.data.production_status || "PENDING",
    };

    const { data, error } = await supabase
      .from("orders")
      .insert(orderData)
      .select()
      .single();

    if (error) {
      void log({
        action: "CREATE",
        entity: "orders",
        status: "FAILED",
        metadata: { error: error.message, input: orderData },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "CREATE",
      entity: "orders",
      record_id: data.id,
      metadata: { after: data },
    });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "An unexpected error occurred";
    void log({
      action: "CREATE",
      entity: "orders",
      status: "FAILED",
      metadata: { error: msg },
    });
    return { success: false, error: msg };
  }
}

export async function updateOrder(
  id: string,
  input: unknown,
): Promise<ActionResult<Order>> {
  const denied = await gate("orders.edit");
  if (denied) return denied;

  const validated = updateOrderSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues
      .map((e: { message: string }) => e.message)
      .join(", ");
    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error, input },
    });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();

    const { data, error } = await supabase
      .from("orders")
      .update(validated.data)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      void log({
        action: "UPDATE",
        entity: "orders",
        record_id: id,
        status: "FAILED",
        metadata: { error: error.message },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      metadata: { before, after: data },
    });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "An unexpected error occurred";
    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error: msg },
    });
    return { success: false, error: msg };
  }
}

export async function updateProductionStatus(
  id: string,
  input: unknown,
): Promise<ActionResult<Order>> {
  const denied = await gate("orders.production");
  if (denied) return denied;

  const validated = updateProductionStatusSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues
      .map((e: { message: string }) => e.message)
      .join(", ");
    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error, context: "production_status" },
    });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("orders")
      .select(
        "oic, production_status, production_photo_urls, production_completed_at",
      )
      .eq("id", id)
      .single();

    const updateData: Partial<
      Pick<
        Order,
        | "production_status"
        | "production_photo_urls"
        | "production_completed_at"
      >
    > = {
      production_status: validated.data.production_status,
    };
    if (validated.data.production_photo_urls !== undefined) {
      updateData.production_photo_urls = validated.data.production_photo_urls;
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
      void log({
        action: "UPDATE",
        entity: "orders",
        record_id: id,
        status: "FAILED",
        metadata: { error: error.message, context: "production_status" },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      metadata: { before, after: { oic: before?.oic, ...updateData }, context: "production_status" },
    });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "An unexpected error occurred";
    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error: msg, context: "production_status" },
    });
    return { success: false, error: msg };
  }
}

export async function deleteOrder(id: string): Promise<ActionResult<void>> {
  const denied = await gate("orders.delete");
  if (denied) return denied;

  try {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();

    const { error } = await supabase.from("orders").delete().eq("id", id);

    if (error) {
      void log({
        action: "DELETE",
        entity: "orders",
        record_id: id,
        status: "FAILED",
        metadata: { error: error.message },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "DELETE",
      entity: "orders",
      record_id: id,
      metadata: { before },
    });
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "An unexpected error occurred";
    void log({
      action: "DELETE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error: msg },
    });
    return { success: false, error: msg };
  }
}

export async function markAsDelivered(
  id: string,
  input?: unknown,
): Promise<ActionResult<Order>> {
  const denied = await gate("orders.deliver");
  if (denied) return denied;

  const validated = updateDeliveryStatusSchema.safeParse(input ?? {});
  if (!validated.success) {
    const error = validated.error.issues
      .map((e: { message: string }) => e.message)
      .join(", ");
    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error, context: "delivery" },
    });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("orders")
      .select("oic, delivered_at")
      .eq("id", id)
      .single();

    const deliveredAt =
      validated.data.delivered_at === null
        ? null
        : (validated.data.delivered_at ?? new Date().toISOString());
    const { data, error } = await supabase
      .from("orders")
      .update({ delivered_at: deliveredAt })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      void log({
        action: "UPDATE",
        entity: "orders",
        record_id: id,
        status: "FAILED",
        metadata: { error: error.message, context: "delivery" },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      metadata: {
        before,
        after: { oic: before?.oic, delivered_at: deliveredAt },
        context: "delivery",
      },
    });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "An unexpected error occurred";
    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      status: "FAILED",
      metadata: { error: msg, context: "delivery" },
    });
    return { success: false, error: msg };
  }
}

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
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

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
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}
