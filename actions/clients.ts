"use server";

import { softDeleteRecord, restoreRecord } from "@/lib/soft-delete";
import { createClient as createSupabaseClient } from "@/lib/supabase/server";
import { createClientSchema, updateClientSchema } from "@/lib/validations";
import type { Client } from "@/types/database";
import { revalidatePath } from "next/cache";
import { log } from "@/lib/audit/log";
import { gate } from "@/lib/auth/require-role";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export async function getClients(): Promise<ActionResult<Client[]>> {
  try {
    const supabase = await createSupabaseClient();
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .is("deleted_at", null)
      .order("name", { ascending: true });
    if (error) return { success: false, error: error.message };
    return { success: true, data: data || [] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function getClientById(id: string): Promise<ActionResult<Client>> {
  try {
    const supabase = await createSupabaseClient();
    const { data, error } = await supabase.from("clients").select("*").eq("id", id).single();
    if (error) return { success: false, error: error.message };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" };
  }
}

export async function createClient(input: unknown): Promise<ActionResult<Client>> {
  const denied = await gate("settings.manage");
  if (denied) return denied;

  const validated = createClientSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "CREATE", entity: "clients", status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createSupabaseClient();
    const { data, error } = await supabase.from("clients").insert(validated.data).select().single();

    if (error) {
      void log({ action: "CREATE", entity: "clients", status: "FAILED", metadata: { error: error.message, input: validated.data } });
      return { success: false, error: error.message };
    }

    void log({ action: "CREATE", entity: "clients", record_id: data.id, metadata: { after: data } });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "CREATE", entity: "clients", status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

export async function updateClient(id: string, input: unknown): Promise<ActionResult<Client>> {
  const denied = await gate("settings.manage");
  if (denied) return denied;

  const validated = updateClientSchema.safeParse(input);
  if (!validated.success) {
    const error = validated.error.issues.map((e: { message: string }) => e.message).join(", ");
    void log({ action: "UPDATE", entity: "clients", record_id: id, status: "FAILED", metadata: { error, input } });
    return { success: false, error };
  }

  try {
    const supabase = await createSupabaseClient();

    const { data: before } = await supabase.from("clients").select("*").eq("id", id).single();

    const { data, error } = await supabase.from("clients").update(validated.data).eq("id", id).select().single();

    if (error) {
      void log({ action: "UPDATE", entity: "clients", record_id: id, status: "FAILED", metadata: { error: error.message } });
      return { success: false, error: error.message };
    }

    void log({ action: "UPDATE", entity: "clients", record_id: id, metadata: { before, after: data } });
    revalidatePath("/");
    return { success: true, data };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "An unexpected error occurred";
    void log({ action: "UPDATE", entity: "clients", record_id: id, status: "FAILED", metadata: { error: msg } });
    return { success: false, error: msg };
  }
}

/** Exclusão lógica: o registro vai para a Lixeira e pode ser restaurado. */
export async function deleteClient(id: string): Promise<ActionResult<void>> {
  return softDeleteRecord("clients", id);
}

export async function restoreClient(id: string): Promise<ActionResult<void>> {
  return restoreRecord("clients", id);
}
