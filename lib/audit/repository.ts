import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AuditLog,
  AuditLogFilters,
  AuditLogInput,
  PaginatedAuditLogs,
} from "@/types/audit";

const TABLE = "audit_logs";

export interface IAuditLogRepository {
  insert(input: AuditLogInput): Promise<void>;
  list(filters: AuditLogFilters): Promise<PaginatedAuditLogs>;
}

export class SupabaseAuditLogRepository implements IAuditLogRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async insert(input: AuditLogInput): Promise<void> {
    const { error } = await this.supabase.from(TABLE).insert({
      action: input.action,
      entity: input.entity,
      record_id: input.record_id ?? null,
      user_id: input.user_id ?? null,
      status: input.status ?? "SUCCESS",
      metadata: input.metadata ?? {},
    });

    if (error) {
      // Auditoria nunca pode quebrar o fluxo principal — apenas logar.
      console.error("[audit] insert failed:", error.message);
    }
  }

  async list(filters: AuditLogFilters): Promise<PaginatedAuditLogs> {
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(200, Math.max(1, filters.pageSize ?? 25));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = this.supabase
      .from(TABLE)
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (filters.startDate) query = query.gte("created_at", filters.startDate);
    if (filters.endDate) query = query.lte("created_at", filters.endDate);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.action) query = query.eq("action", filters.action);
    if (filters.entity) query = query.eq("entity", filters.entity);
    if (filters.search) {
      const term = filters.search.trim().replace(/%/g, "\\%");
      // Busca em: record_id, oic dentro de metadata.after e metadata.before
      query = query.or(
        `record_id.ilike.%${term}%,metadata->after->>oic.ilike.%${term}%,metadata->before->>oic.ilike.%${term}%`,
      );
    }

    const { data, error, count } = await query;
    if (error) {
      console.error("[audit] list failed:", error.code, error.message);
      throw new Error(error.message);
    }

    const total = count ?? 0;
    return {
      rows: (data ?? []) as AuditLog[],
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }
}
