import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  SupabaseAuditLogRepository,
  type IAuditLogRepository,
} from "./repository";
import type {
  AuditLogFilters,
  AuditLogInput,
  PaginatedAuditLogs,
} from "@/types/audit";

export class AuditLogService {
  constructor(private readonly repo: IAuditLogRepository) {}

  async record(input: AuditLogInput): Promise<void> {
    await this.repo.insert(input);
  }

  async list(filters: AuditLogFilters): Promise<PaginatedAuditLogs> {
    return this.repo.list(filters);
  }
}

export async function getAuditLogService(): Promise<AuditLogService> {
  const supabase = await createClient();
  return new AuditLogService(new SupabaseAuditLogRepository(supabase));
}

export async function resolveCurrentUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}
