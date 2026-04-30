import "server-only";
import type { AuditAction, AuditMetadata } from "@/types/audit";
import { getAuditLogService, resolveCurrentUserId } from "./service";

type ActionResult<T> =
  | { success: true; data?: T }
  | { success: false; error: string };

type AnyArgs = readonly unknown[];

export interface AuditContext<TArgs extends AnyArgs, TData> {
  args: TArgs;
  result: ActionResult<TData> | undefined;
  error: unknown;
}

export interface WithAuditOptions<TArgs extends AnyArgs, TData> {
  action: AuditAction;
  entity: string;
  /** Resolve o ID do registro alvo a partir dos args/result. */
  recordId?: (ctx: AuditContext<TArgs, TData>) => string | null | undefined;
  /** Estado anterior — útil em UPDATE/DELETE. Pode ser async. */
  before?: (
    args: TArgs,
  ) => unknown | null | undefined | Promise<unknown | null | undefined>;
  /** Metadados extras a serem mesclados no payload. */
  metadata?: (ctx: AuditContext<TArgs, TData>) => AuditMetadata | undefined;
}

/**
 * Decorator para Server Actions que executam mutações.
 *
 * - Loga SUCCESS quando `result.success === true` (ou retornou void sem erro).
 * - Loga FAILED quando lançou exceção ou retornou `{ success: false }`.
 * - Nunca propaga falha do logger para o fluxo principal.
 * - Não use em handlers de leitura (GET). Auditoria é apenas para mutações.
 */
export function withAudit<TArgs extends AnyArgs, TData>(
  options: WithAuditOptions<TArgs, TData>,
  fn: (...args: TArgs) => Promise<ActionResult<TData>>,
): (...args: TArgs) => Promise<ActionResult<TData>> {
  return async (...args: TArgs): Promise<ActionResult<TData>> => {
    const beforeSnapshot = options.before
      ? await safeCall(() => options.before!(args))
      : undefined;

    let result: ActionResult<TData> | undefined;
    let thrown: unknown;

    try {
      result = await fn(...args);
      return result;
    } catch (err) {
      thrown = err;
      throw err;
    } finally {
      // Logging best-effort: nunca derruba o fluxo do caller.
      void persist({
        options,
        ctx: { args, result, error: thrown },
        beforeSnapshot,
      });
    }
  };
}

async function persist<TArgs extends AnyArgs, TData>(params: {
  options: WithAuditOptions<TArgs, TData>;
  ctx: AuditContext<TArgs, TData>;
  beforeSnapshot: unknown;
}) {
  try {
    const { options, ctx, beforeSnapshot } = params;
    const failed = !!ctx.error || ctx.result?.success === false;

    const status = failed ? "FAILED" : "SUCCESS";
    const errorMessage =
      ctx.error instanceof Error
        ? ctx.error.message
        : ctx.result && ctx.result.success === false
          ? ctx.result.error
          : undefined;

    const after =
      ctx.result && ctx.result.success ? (ctx.result.data ?? null) : null;

    const extra = options.metadata?.(ctx) ?? {};
    const metadata: AuditMetadata = {
      before: beforeSnapshot ?? null,
      after,
      ...(errorMessage ? { error: errorMessage } : {}),
      ...extra,
    };

    const recordId =
      options.recordId?.(ctx) ?? extractRecordId(after) ?? null;

    const userId = await resolveCurrentUserId();
    const service = await getAuditLogService();
    await service.record({
      action: options.action,
      entity: options.entity,
      record_id: recordId,
      user_id: userId,
      status,
      metadata,
    });
  } catch (err) {
    console.error("[audit] persist failed:", err);
  }
}

async function safeCall<T>(fn: () => Promise<T> | T): Promise<T | undefined> {
  try {
    return await fn();
  } catch {
    return undefined;
  }
}

function extractRecordId(value: unknown): string | null {
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id;
    if (typeof id === "string" || typeof id === "number") return String(id);
  }
  return null;
}
