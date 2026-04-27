"use server";

import { createClient } from "@/lib/supabase/server";
import {
  createWeightSchema,
  updateWeightSchema,
  createBagTypeSchema,
  updateBagTypeSchema,
} from "@/lib/validations";
import type { Weight, BagType } from "@/types/database";
import { revalidatePath } from "next/cache";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// =============================================================================
// WEIGHTS
// =============================================================================

/**
 * Get all weights
 */
export async function getWeights(): Promise<ActionResult<Weight[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("weights")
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
 * Get a single weight by ID
 */
export async function getWeightById(id: string): Promise<ActionResult<Weight>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("weights")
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
 * Create a new weight
 */
export async function createWeight(
  input: unknown,
): Promise<ActionResult<Weight>> {
  try {
    const validated = createWeightSchema.safeParse(input);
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
      .from("weights")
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
 * Update an existing weight
 */
export async function updateWeight(
  id: string,
  input: unknown,
): Promise<ActionResult<Weight>> {
  try {
    const validated = updateWeightSchema.safeParse(input);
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
      .from("weights")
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
 * Delete a weight
 */
export async function deleteWeight(id: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.from("weights").delete().eq("id", id);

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

// =============================================================================
// BAG TYPES
// =============================================================================

/**
 * Get all bag types
 */
export async function getBagTypes(): Promise<ActionResult<BagType[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("bag_types")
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
 * Get a single bag type by ID
 */
export async function getBagTypeById(
  id: string,
): Promise<ActionResult<BagType>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("bag_types")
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
 * Create a new bag type
 */
export async function createBagType(
  input: unknown,
): Promise<ActionResult<BagType>> {
  try {
    const validated = createBagTypeSchema.safeParse(input);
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
      .from("bag_types")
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
 * Update an existing bag type
 */
export async function updateBagType(
  id: string,
  input: unknown,
): Promise<ActionResult<BagType>> {
  try {
    const validated = updateBagTypeSchema.safeParse(input);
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
      .from("bag_types")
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
 * Delete a bag type
 */
export async function deleteBagType(id: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.from("bag_types").delete().eq("id", id);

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
