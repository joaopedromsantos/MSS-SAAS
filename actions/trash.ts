"use server";

import { restoreRecord, type SoftDeleteTable } from "@/lib/soft-delete";

type ActionResult = { success: boolean; error?: string };

const RESTORABLE: SoftDeleteTable[] = [
  "orders",
  "clients",
  "weights",
  "bag_types",
  "inventory_movements",
];

/** Restaura um item da Lixeira. A permissão é checada por tipo de registro. */
export async function restoreFromTrash(
  table: SoftDeleteTable,
  id: string,
): Promise<ActionResult> {
  if (!RESTORABLE.includes(table) || !id) {
    return { success: false, error: "Item inválido." };
  }
  return restoreRecord(table, id);
}
