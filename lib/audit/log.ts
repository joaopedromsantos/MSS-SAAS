import "server-only";
import { getAuditLogService, resolveCurrentUserId } from "./service";
import type { AuditAction, AuditMetadata, AuditStatus } from "@/types/audit";

interface LogOptions {
  action: AuditAction;
  entity: string;
  record_id?: string | null;
  status?: AuditStatus;
  metadata?: AuditMetadata;
}

/**
 * Registra um evento de auditoria de forma best-effort.
 * Nunca lança exceção — falha silenciosamente para não quebrar o fluxo principal.
 */
export async function log(opts: LogOptions): Promise<void> {
  try {
    const [service, userId] = await Promise.all([
      getAuditLogService(),
      resolveCurrentUserId(),
    ]);
    await service.record({
      action: opts.action,
      entity: opts.entity,
      record_id: opts.record_id ?? null,
      user_id: userId,
      status: opts.status ?? "SUCCESS",
      metadata: opts.metadata ?? {},
    });
  } catch (err) {
    console.error("[audit] log failed:", err);
  }
}
