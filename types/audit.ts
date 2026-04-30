export type AuditAction = "CREATE" | "UPDATE" | "DELETE";
export type AuditStatus = "SUCCESS" | "FAILED";

export interface AuditMetadata {
  before?: unknown;
  after?: unknown;
  error?: string;
  [key: string]: unknown;
}

export interface AuditLog {
  id: string;
  created_at: string;
  action: AuditAction;
  entity: string;
  record_id: string | null;
  user_id: string | null;
  status: AuditStatus;
  metadata: AuditMetadata;
}

export interface AuditLogInput {
  action: AuditAction;
  entity: string;
  record_id?: string | null;
  user_id?: string | null;
  status?: AuditStatus;
  metadata?: AuditMetadata;
}

export interface AuditLogFilters {
  startDate?: string;
  endDate?: string;
  status?: AuditStatus;
  action?: AuditAction;
  entity?: string;
  search?: string; // busca em record_id, oic (metadata.after/before)
  page?: number;
  pageSize?: number;
}

export interface PaginatedAuditLogs {
  rows: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
