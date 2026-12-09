"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { log } from "@/lib/audit/log";
import { gate } from "@/lib/auth/require-role";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import type { RoleType } from "@/types/database";

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export interface UserRow {
  id: string;
  email: string | null;
  name: string | null;
  role: RoleType;
  created_at: string;
}

export async function listUsers(): Promise<ActionResult<UserRow[]>> {
  const denied = await gate("users.manage");
  if (denied) return denied;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, name, role, created_at")
      .order("created_at", { ascending: false });

    if (error) return { success: false, error: error.message };
    return { success: true, data: (data ?? []) as UserRow[] };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

const VALID_ROLES: RoleType[] = ["DEV", "ADMIN", "MANAGER", "USER"];

export async function updateUserRole(
  userId: string,
  role: RoleType,
): Promise<ActionResult<UserRow>> {
  const denied = await gate("users.manage");
  if (denied) return denied;

  if (!userId || !VALID_ROLES.includes(role)) {
    void log({
      action: "UPDATE",
      entity: "profiles",
      record_id: userId || null,
      status: "FAILED",
      metadata: { error: "Invalid input", userId, role },
    });
    return { success: false, error: "Dados inválidos." };
  }

  try {
    const me = await getCurrentUser();
    const supabase = await createClient();

    const { data: target, error: fetchError } = await supabase
      .from("profiles")
      .select("id, email, name, role, created_at")
      .eq("id", userId)
      .single();

    if (fetchError || !target) {
      return { success: false, error: "Usuário não encontrado." };
    }

    if (target.role === role) {
      return { success: true, data: target as UserRow };
    }

    // Só um Dev pode conceder ou alterar a permissão Dev.
    if ((role === "DEV" || target.role === "DEV") && me?.role !== "DEV") {
      return {
        success: false,
        error: "Apenas um Dev pode conceder ou alterar a permissão Dev.",
      };
    }

    // Bloqueia rebaixar o último ADMIN
    if (target.role === "ADMIN" && role !== "ADMIN") {
      const { count } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "ADMIN");

      if ((count ?? 0) <= 1) {
        return {
          success: false,
          error:
            "Não é possível rebaixar o único administrador. Promova outro usuário primeiro.",
        };
      }
    }

    // Bloqueia o ADMIN logado de se rebaixar
    if (me?.id === userId && me.role === "ADMIN" && role !== "ADMIN") {
      return {
        success: false,
        error:
          "Você não pode rebaixar a sua própria conta. Peça a outro administrador.",
      };
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ role })
      .eq("id", userId)
      .select("id, email, name, role, created_at")
      .single();

    if (error) {
      void log({
        action: "UPDATE",
        entity: "profiles",
        record_id: userId,
        status: "FAILED",
        metadata: { error: error.message, role },
      });
      return { success: false, error: error.message };
    }

    void log({
      action: "UPDATE",
      entity: "profiles",
      record_id: userId,
      metadata: { before: target, after: data },
    });
    revalidatePath("/dashboard/settings/users");
    return { success: true, data: data as UserRow };
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "An unexpected error occurred";
    void log({
      action: "UPDATE",
      entity: "profiles",
      record_id: userId,
      status: "FAILED",
      metadata: { error: msg },
    });
    return { success: false, error: msg };
  }
}
