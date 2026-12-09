import "server-only";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { log } from "@/lib/audit/log";
import { requireCapability, isAuthError } from "@/lib/auth/require-role";
import type { Capability } from "@/lib/auth/can";

/** Tabelas com exclusão lógica (coluna deleted_at). */
export type SoftDeleteTable =
  | "orders"
  | "clients"
  | "weights"
  | "bag_types"
  | "inventory_movements";

/** Quem pode excluir/restaurar cada tipo de registro. */
export const SOFT_DELETE_CAPABILITY: Record<SoftDeleteTable, Capability> = {
  orders: "orders.delete",
  clients: "settings.manage",
  weights: "settings.manage",
  bag_types: "settings.manage",
  inventory_movements: "inventory.manage",
};

type Result = { success: boolean; error?: string };

function friendlyError(message: string): string {
  if (/duplicate key|unique/i.test(message)) {
    return "Já existe um registro ativo com esse nome. Renomeie ou exclua o outro antes de restaurar.";
  }
  return message;
}

async function setDeleted(
  table: SoftDeleteTable,
  id: string,
  deleted: boolean,
): Promise<Result> {
  let userId: string;
  try {
    const user = await requireCapability(SOFT_DELETE_CAPABILITY[table]);
    userId = user.id;
  } catch (err) {
    if (isAuthError(err)) return { success: false, error: err.message };
    throw err;
  }

  try {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from(table)
      .select("*")
      .eq("id", id)
      .single();

    if (!before) return { success: false, error: "Registro não encontrado." };
    if (deleted && before.deleted_at) return { success: true };
    if (!deleted && !before.deleted_at) return { success: true };

    const patch = deleted
      ? { deleted_at: new Date().toISOString(), deleted_by: userId }
      : { deleted_at: null, deleted_by: null };

    const { data: after, error } = await supabase
      .from(table)
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      void log({
        action: deleted ? "DELETE" : "UPDATE",
        entity: table,
        record_id: id,
        status: "FAILED",
        metadata: { error: error.message, soft_delete: true, restore: !deleted },
      });
      return { success: false, error: friendlyError(error.message) };
    }

    void log({
      action: deleted ? "DELETE" : "UPDATE",
      entity: table,
      record_id: id,
      metadata: { before, after, soft_delete: true, restore: !deleted },
    });
    revalidatePath("/", "layout");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erro inesperado.";
    return { success: false, error: msg };
  }
}

export function softDeleteRecord(table: SoftDeleteTable, id: string) {
  return setDeleted(table, id, true);
}

export function restoreRecord(table: SoftDeleteTable, id: string) {
  return setDeleted(table, id, false);
}
