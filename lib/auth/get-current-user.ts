import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { RoleType } from "@/types/database";

export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  role: RoleType;
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, name, role")
    .eq("id", user.id)
    .single();
  if (!profile) return null;

  return {
    id: user.id,
    email: profile.email ?? user.email ?? "",
    name: profile.name ?? null,
    role: profile.role as RoleType,
  };
});
