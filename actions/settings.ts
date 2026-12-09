"use server";

import { softDeleteRecord, restoreRecord } from "@/lib/soft-delete";
import { createClient } from "@/lib/supabase/server";
import {
  createWeightSchema,
  updateWeightSchema,
  createBagTypeSchema,
  updateBagTypeSchema,
} from "@/lib/validations";
import type { Weight, BagType } from "@/types/database";
import { revalidatePath } from "next/cache";
import { log } from "@/lib/audit/log";
import { gate } from "@/lib/auth/require-role";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// =============================================================================
// WEIGHTS
// =============================================================================

export async function getWeights(): Promise<ActionResult<Weight[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("weights").select("*").is("deleted_at", null).order("name", { ascending: true });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getWeightById(id: string): Promise<ActionResult<Weight>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("weights").select("*").eq("id", id).single();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function createWeight(input: unknown): Promise<ActionResult<Weight>> {
  const denied = await gate("settings.manage");
  if (denied) return denied;

  const validated = createWeightSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "CREATE", entity: "weights", status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("weights").insert(validated.data).select().single();
    if (error) {
      void log({ action: "CREATE", entity: "weights", status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }
    void log({ action: "CREATE", entity: "weights", record_id: data.id, metadata: { after: data } });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "CREATE", entity: "weights", status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

export async function updateWeight(id: string, input: unknown): Promise<ActionResult<Weight>> {
  const denied = await gate("settings.manage");
  if (denied) return denied;

  const validated = updateWeightSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "UPDATE", entity: "weights", record_id: id, status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase.from("weights").select("*").eq("id", id).single();

    const { data, error } = await supabase.from("weights").update(validated.data).eq("id", id).select().single();
    if (error) {
      void log({ action: "UPDATE", entity: "weights", record_id: id, status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }
    void log({ action: "UPDATE", entity: "weights", record_id: id, metadata: { before, after: data } });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "weights", record_id: id, status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

/** Exclusão lógica: o registro vai para a Lixeira e pode ser restaurado. */
export async function deleteWeight(id: string): Promise<ActionResult<void>> {
  return softDeleteRecord("weights", id);
}

export async function restoreWeight(id: string): Promise<ActionResult<void>> {
  return restoreRecord("weights", id);
}

// =============================================================================
// BAG TYPES
// =============================================================================

export async function getBagTypes(): Promise<ActionResult<BagType[]>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("bag_types").select("*").is("deleted_at", null).order("name", { ascending: true });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getBagTypeById(id: string): Promise<ActionResult<BagType>> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("bag_types").select("*").eq("id", id).single();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function createBagType(input: unknown): Promise<ActionResult<BagType>> {
  const denied = await gate("settings.manage");
  if (denied) return denied;

  const validated = createBagTypeSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "CREATE", entity: "bag_types", status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("bag_types").insert(validated.data).select().single();
    if (error) {
      void log({ action: "CREATE", entity: "bag_types", status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }
    void log({ action: "CREATE", entity: "bag_types", record_id: data.id, metadata: { after: data } });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "CREATE", entity: "bag_types", status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

export async function updateBagType(id: string, input: unknown): Promise<ActionResult<BagType>> {
  const denied = await gate("settings.manage");
  if (denied) return denied;

  const validated = updateBagTypeSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "UPDATE", entity: "bag_types", record_id: id, status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase.from("bag_types").select("*").eq("id", id).single();

    const { data, error } = await supabase.from("bag_types").update(validated.data).eq("id", id).select().single();
    if (error) {
      void log({ action: "UPDATE", entity: "bag_types", record_id: id, status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }
    void log({ action: "UPDATE", entity: "bag_types", record_id: id, metadata: { before, after: data } });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "bag_types", record_id: id, status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

/** Exclusão lógica: o registro vai para a Lixeira e pode ser restaurado. */
export async function deleteBagType(id: string): Promise<ActionResult<void>> {
  return softDeleteRecord("bag_types", id);
}

export async function restoreBagType(id: string): Promise<ActionResult<void>> {
  return restoreRecord("bag_types", id);
}
