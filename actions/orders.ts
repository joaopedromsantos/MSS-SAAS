"use server";

import { softDeleteRecord, restoreRecord } from "@/lib/soft-delete";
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
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { can } from "@/lib/auth/can";
import { z } from "zod";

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
      .is("deleted_at", null)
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
      .is("deleted_at", null)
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

    if (!before) return { success: false, error: "Pedido não encontrado." };
    if (before.deleted_at) {
      return { success: false, error: "Pedido está na Lixeira. Restaure antes de editar." };
    }
    if (before.is_billed) {
      const locked = (["quantity", "client_id", "weight_id", "bag_type_id"] as const).filter(
        (k) => validated.data[k] !== undefined && validated.data[k] !== before[k],
      );
      if (locked.length > 0) {
        return {
          success: false,
          error:
            "Pedido já cobrado: cliente, peso, tipo e quantidade não podem mudar. Volte a cobrança para pendente no Financeiro antes.",
        };
      }
    }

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
        "oic, production_status, production_photo_urls, production_completed_at, is_billed, deleted_at",
      )
      .eq("id", id)
      .single();

    if (!before) return { success: false, error: "Pedido não encontrado." };
    if (before.deleted_at) {
      return { success: false, error: "Pedido está na Lixeira." };
    }
    const reopening =
      before.production_status === "COMPLETED" &&
      validated.data.production_status === "PENDING";
    if (reopening) {
      const me = await getCurrentUser();
      if (!me || !can(me.role, "orders.edit")) {
        return { success: false, error: "Só gerente ou administrador pode reabrir a produção." };
      }
      if (before.is_billed) {
        return { success: false, error: "Pedido já cobrado. Volte a cobrança para pendente antes de reabrir." };
      }
    }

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
    } else if (reopening) {
      updateData.production_completed_at = null;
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

const productionPhotosSchema = z.array(z.string().url("URL inválida")).max(50, "Máximo de 50 fotos por pedido");

/**
 * Atualiza só as fotos de produção. Liberado para quem faz produção
 * (inclusive o perfil Produção), sem permitir editar o resto do pedido.
 * Remover uma foto só a tira do pedido — o arquivo continua no storage.
 */
export async function updateProductionPhotos(
  id: string,
  urls: unknown,
): Promise<ActionResult<Order>> {
  const denied = await gate("orders.production");
  if (denied) return denied;

  const validated = productionPhotosSchema.safeParse(urls);
  if (!validated.success) {
    return { success: false, error: validated.error.issues.map((e) => e.message).join(", ") };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("orders")
      .select("oic, production_photo_urls, deleted_at")
      .eq("id", id)
      .single();
    if (!before) return { success: false, error: "Pedido não encontrado." };
    if (before.deleted_at) return { success: false, error: "Pedido está na Lixeira." };

    const { data, error } = await supabase
      .from("orders")
      .update({ production_photo_urls: validated.data })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      void log({
        action: "UPDATE",
        entity: "orders",
        record_id: id,
        status: "FAILED",
        metadata: { error: error.message, context: "production_photos" },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "UPDATE",
      entity: "orders",
      record_id: id,
      metadata: {
        before: { oic: before.oic, production_photo_urls: before.production_photo_urls },
        after: { oic: before.oic, production_photo_urls: validated.data },
        context: "production_photos",
      },
    });
    revalidatePath("/", "layout");
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Erro inesperado." };
  }
}

/** Volta um pedido concluído para "Pendente" (gerente/admin; só se não cobrado). */
export async function reopenProduction(id: string): Promise<ActionResult<Order>> {
  const denied = await gate("orders.edit");
  if (denied) return denied;
  return updateProductionStatus(id, { production_status: "PENDING" });
}

/** Exclusão lógica: o registro vai para a Lixeira e pode ser restaurado. */
export async function deleteOrder(id: string): Promise<ActionResult<void>> {
  return softDeleteRecord("orders", id);
}

export async function restoreOrder(id: string): Promise<ActionResult<void>> {
  return restoreRecord("orders", id);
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
      .is("deleted_at", null)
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
      .is("deleted_at", null)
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
