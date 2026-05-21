"use server";

import { createClient } from "@/lib/supabase/server";
import {
  createInventoryMovementSchema,
  updateInventoryMovementSchema,
} from "@/lib/validations";
import type { InventoryMovement, ConsolidatedInventory } from "@/types/database";
import { revalidatePath } from "next/cache";
import { log } from "@/lib/audit/log";
import { gate } from "@/lib/auth/require-role";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type InventoryMovementWithDetails = InventoryMovement & {
  client: { id: string; name: string };
  weight: { id: string; name: string };
  bag_type: { id: string; name: string };
};

export async function getInventoryMovements(): Promise<ActionResult<InventoryMovement[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("inventory_movements").select("*").order("movement_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getInventoryMovementsWithDetails(): Promise<ActionResult<InventoryMovementWithDetails[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("inventory_movements")
      .select(`*, client:clients(id, name), weight:weights(id, name), bag_type:bag_types(id, name)`)
      .order("movement_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getInventoryMovementById(id: string): Promise<ActionResult<InventoryMovement>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("inventory_movements").select("*").eq("id", id).single();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function createInventoryMovement(input: unknown): Promise<ActionResult<InventoryMovement>> {
  const denied = await gate("inventory.manage");
  if (denied) return denied;

  const validated = createInventoryMovementSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "CREATE", entity: "inventory_movements", status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const movementData = {
      ...validated.data,
      movement_date: validated.data.movement_date || new Date().toISOString(),
    };

    const { data, error } = await supabase.from("inventory_movements").insert(movementData).select().single();

    if (error) {
      void log({ action: "CREATE", entity: "inventory_movements", status: "FAILED", metadata: { error: error.message, input: movementData } });
      return { success: false, error: error.message };
    }

    void log({ action: "CREATE", entity: "inventory_movements", record_id: data.id, metadata: { after: data } });
    revalidatePath("/dashboard/estoque");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "CREATE", entity: "inventory_movements", status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

export async function updateInventoryMovement(id: string, input: unknown): Promise<ActionResult<InventoryMovement>> {
  const denied = await gate("inventory.manage");
  if (denied) return denied;

  const validated = updateInventoryMovementSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "UPDATE", entity: "inventory_movements", record_id: id, status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase.from("inventory_movements").select("*").eq("id", id).single();

    const { data, error } = await supabase.from("inventory_movements").update(validated.data).eq("id", id).select().single();

    if (error) {
      void log({ action: "UPDATE", entity: "inventory_movements", record_id: id, status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }

    void log({ action: "UPDATE", entity: "inventory_movements", record_id: id, metadata: { before, after: data } });
    revalidatePath("/dashboard/estoque");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "inventory_movements", record_id: id, status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

export async function deleteInventoryMovement(id: string): Promise<ActionResult<void>> {
  const denied = await gate("inventory.manage");
  if (denied) return denied;

  try {
    const supabase = await createClient();
    const { data: before } = await supabase.from("inventory_movements").select("*").eq("id", id).single();

    const { error } = await supabase.from("inventory_movements").delete().eq("id", id);

    if (error) {
      void log({ action: "DELETE", entity: "inventory_movements", record_id: id, status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }

    void log({ action: "DELETE", entity: "inventory_movements", record_id: id, metadata: { before } });
    revalidatePath("/dashboard/estoque");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "DELETE", entity: "inventory_movements", record_id: id, status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

export async function getConsolidatedInventory(): Promise<ActionResult<ConsolidatedInventory[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("consolidated_inventory").select("*").order("client_name", { ascending: true });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getConsolidatedInventoryByClient(clientId: string): Promise<ActionResult<ConsolidatedInventory[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("consolidated_inventory").select("*").eq("client_id", clientId);
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}
