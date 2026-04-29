"use server";

import { createClient } from "@/lib/supabase/server";
import {
  createInventoryMovementSchema,
  updateInventoryMovementSchema,
} from "@/lib/validations";
import type {
  InventoryMovement,
  ConsolidatedInventory,
} from "@/types/database";
import { revalidatePath } from "next/cache";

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

/**
 * Get all inventory movements
 */
export async function getInventoryMovements(): Promise<
  ActionResult<InventoryMovement[]>
> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("inventory_movements")
      .select("*")
      .order("movement_date", { ascending: false });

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
 * Get inventory movements with related data (clients, weights, bag types)
 */
export async function getInventoryMovementsWithDetails(): Promise<
  ActionResult<InventoryMovementWithDetails[]>
> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("inventory_movements")
      .select(
        `
        *,
        client:clients(id, name),
        weight:weights(id, name),
        bag_type:bag_types(id, name)
      `,
      )
      .order("movement_date", { ascending: false });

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
 * Get a single inventory movement by ID
 */
export async function getInventoryMovementById(
  id: string,
): Promise<ActionResult<InventoryMovement>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("inventory_movements")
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
 * Register a new inventory movement (IN or OUT)
 */
export async function createInventoryMovement(
  input: unknown,
): Promise<ActionResult<InventoryMovement>> {
  try {
    // Validate input
    const validated = createInventoryMovementSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createClient();

    // Prepare data with default movement_date if not provided
    const movementData = {
      ...validated.data,
      movement_date: validated.data.movement_date || new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("inventory_movements")
      .insert(movementData)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/estoque");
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
 * Update an existing inventory movement
 */
export async function updateInventoryMovement(
  id: string,
  input: unknown,
): Promise<ActionResult<InventoryMovement>> {
  try {
    // Validate input
    const validated = updateInventoryMovementSchema.safeParse(input);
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
      .from("inventory_movements")
      .update(validated.data)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/estoque");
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
 * Delete an inventory movement
 */
export async function deleteInventoryMovement(
  id: string,
): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from("inventory_movements")
      .delete()
      .eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/estoque");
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
 * Get consolidated inventory view
 */
export async function getConsolidatedInventory(): Promise<
  ActionResult<ConsolidatedInventory[]>
> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("consolidated_inventory")
      .select("*")
      .order("client_name", { ascending: true });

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
 * Get consolidated inventory filtered by client
 */
export async function getConsolidatedInventoryByClient(
  clientId: string,
): Promise<ActionResult<ConsolidatedInventory[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("consolidated_inventory")
      .select("*")
      .eq("client_id", clientId);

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
