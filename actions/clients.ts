"use server";

import { createClient as createSupabaseClient } from "@/lib/supabase/server";
import { createClientSchema, updateClientSchema } from "@/lib/validations";
import type { Client } from "@/types/database";
import { revalidatePath } from "next/cache";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Get all clients
 */
export async function getClients(): Promise<ActionResult<Client[]>> {
  try {
    const supabase = await createSupabaseClient();

    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("name", { ascending: true });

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
 * Get a single client by ID
 */
export async function getClientById(id: string): Promise<ActionResult<Client>> {
  try {
    const supabase = await createSupabaseClient();

    const { data, error } = await supabase
      .from("clients")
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
 * Create a new client
 */
export async function createClient(
  input: unknown,
): Promise<ActionResult<Client>> {
  try {
    // Validate input
    const validated = createClientSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createSupabaseClient();

    const { data, error } = await supabase
      .from("clients")
      .insert(validated.data)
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
 * Update an existing client
 */
export async function updateClient(
  id: string,
  input: unknown,
): Promise<ActionResult<Client>> {
  try {
    // Validate input
    const validated = updateClientSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues
          .map((e: { message: string }) => e.message)
          .join(", "),
      };
    }

    const supabase = await createSupabaseClient();

    const { data, error } = await supabase
      .from("clients")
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
 * Delete a client
 */
export async function deleteClient(id: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createSupabaseClient();

    const { error } = await supabase.from("clients").delete().eq("id", id);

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
