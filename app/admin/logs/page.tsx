import { redirect } from "next/navigation";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Activity, Pencil, Plus, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAuditLogService } from "@/lib/audit/service";
import { requireCapability, isAuthError } from "@/lib/auth/require-role";
import type {
  AuditAction,
  AuditLog,
  AuditLogFilters,
  AuditMetadata,
  AuditStatus,
} from "@/types/audit";
import { LogsFilters } from "./logs-filters";
import { LogsPagination } from "./logs-pagination";
import { LogDetail } from "./log-detail";

export const ENTITY_LABELS: Record<string, string> = {
  clients: "Clientes",
  weights: "Pesos",
  bag_types: "Tipos de Sacas",
  inventory_movements: "Movimentações de Estoque",
  orders: "Pedidos",
  deliveries: "Entregas",
  billing: "Faturamento",
};

const ENTITIES_WITH_OIC = new Set(["orders", "deliveries", "billing"]);
const ENTITIES = Object.keys(ENTITY_LABELS);

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminLogsPage({ searchParams }: PageProps) {
  try {
    await requireCapability("logs.read");
  } catch (err) {
    if (isAuthError(err)) redirect("/forbidden");
    throw err;
  }

  const sp = await searchParams;
  const filters = parseFilters(sp);

  const service = await getAuditLogService();
  const { rows, total, page, pageSize, totalPages } = await service.list(filters);

  const successCount = rows.filter((r) => r.status === "SUCCESS").length;
  const failedCount = rows.filter((r) => r.status === "FAILED").length;

  const entityOptions = ENTITIES.map((value) => ({
    value,
    label: ENTITY_LABELS[value] ?? value,
  }));

  return (
    <div className="w-full px-4 py-8 md:container md:mx-auto space-y-6">
      <Header successCount={successCount} failedCount={failedCount} total={total} />

      <LogsFilters entities={entityOptions} />

      <section className="rounded-md border border-border bg-muted/20 shadow-sm">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs uppercase tracking-wider text-muted-foreground font-mono">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          trilha de auditoria · {total.toLocaleString("pt-BR")} registros
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                Data/Hora
              </TableHead>
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                Ação
              </TableHead>
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                Status
              </TableHead>
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                Módulo
              </TableHead>
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                OIC ou Identificação
              </TableHead>
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                Usuário
              </TableHead>
              <TableHead className="text-muted-foreground font-mono text-[11px] uppercase">
                Detalhes
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent border-border">
                <TableCell colSpan={7} className="text-center text-muted-foreground py-10">
                  Nenhum evento encontrado para os filtros selecionados.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => <LogRow key={row.id} log={row} />)
            )}
          </TableBody>
        </Table>

        <LogsPagination
          page={page}
          totalPages={totalPages}
          total={total}
          pageSize={pageSize}
        />
      </section>
    </div>
  );
}

function Header({
  successCount,
  failedCount,
  total,
}: {
  successCount: number;
  failedCount: number;
  total: number;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="rounded-md border border-border bg-muted p-2">
          <ShieldCheck className="h-5 w-5 text-emerald-500" />
        </div>
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight font-mono">
            Trilha de Auditoria
          </h1>
          <p className="text-xs md:text-sm text-muted-foreground font-mono">
            Histórico imutável de mutações do sistema (Criação / Edição / Exclusão).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono text-xs">
        <Stat label="total" value={total} accent="text-foreground" />
        <Stat
          label="sucesso"
          value={successCount}
          accent="text-emerald-600 dark:text-emerald-400"
          icon={<Activity className="h-3 w-3" />}
        />
        <Stat
          label="falha"
          value={failedCount}
          accent="text-rose-600 dark:text-rose-400"
          icon={<XCircle className="h-3 w-3" />}
        />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
  icon,
}: {
  label: string;
  value: number;
  accent: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/60 px-3 py-2">
      <div className="flex items-center justify-between text-muted-foreground uppercase tracking-wider text-[10px]">
        <span>{label}</span>
        {icon}
      </div>
      <div className={cn("text-lg leading-tight", accent)}>
        {value.toLocaleString("pt-BR")}
      </div>
    </div>
  );
}

function extractOic(metadata: AuditMetadata): string | null {
  const sources = [
    metadata?.after,
    metadata?.before,
  ] as (Record<string, unknown> | null | undefined)[];

  for (const src of sources) {
    if (src && typeof src === "object" && "oic" in src && src.oic) {
      return String(src.oic);
    }
  }
  return null;
}

function LogRow({ log }: { log: AuditLog }) {
  const userLabel = log.user_id ? log.user_id.slice(0, 8) : "sistema";
  const entityLabel = ENTITY_LABELS[log.entity] ?? log.entity;
  const showOic = ENTITIES_WITH_OIC.has(log.entity);
  const oic = showOic ? extractOic(log.metadata) : null;

  return (
    <TableRow className="border-border hover:bg-muted/40">
      <TableCell className="font-mono text-xs text-muted-foreground">
        {format(new Date(log.created_at), "dd/MM/yy HH:mm:ss", { locale: ptBR })}
      </TableCell>
      <TableCell>
        <ActionBadge action={log.action} />
      </TableCell>
      <TableCell>
        <StatusBadge status={log.status} />
      </TableCell>
      <TableCell className="font-mono text-xs text-foreground">
        {entityLabel}
      </TableCell>
      <TableCell className="font-mono text-xs">
        {oic ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-foreground font-semibold">{oic}</span>
            {log.record_id && (
              <span className="text-muted-foreground text-[10px]">{truncate(log.record_id, 10)}</span>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">
            {log.record_id ? truncate(log.record_id, 12) : "—"}
          </span>
        )}
      </TableCell>
      <TableCell className="font-mono text-xs text-muted-foreground">
        {userLabel}
      </TableCell>
      <TableCell>
        <LogDetail metadata={log.metadata} />
      </TableCell>
    </TableRow>
  );
}

function ActionBadge({ action }: { action: AuditAction }) {
  const map: Record<
    AuditAction,
    { label: string; cls: string; icon: React.ReactNode }
  > = {
    CREATE: {
      label: "Criado",
      cls: "border-sky-400/60 text-sky-700 bg-sky-100/80 dark:border-sky-700/60 dark:text-sky-300 dark:bg-sky-950/40",
      icon: <Plus className="h-3 w-3" />,
    },
    UPDATE: {
      label: "Editado",
      cls: "border-amber-400/60 text-amber-700 bg-amber-100/80 dark:border-amber-700/60 dark:text-amber-300 dark:bg-amber-950/40",
      icon: <Pencil className="h-3 w-3" />,
    },
    DELETE: {
      label: "Excluído",
      cls: "border-rose-400/60 text-rose-700 bg-rose-100/80 dark:border-rose-700/60 dark:text-rose-300 dark:bg-rose-950/40",
      icon: <Trash2 className="h-3 w-3" />,
    },
  };
  const m = map[action];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px]",
        m.cls,
      )}
    >
      {m.icon}
      {m.label}
    </span>
  );
}

function StatusBadge({ status }: { status: AuditStatus }) {
  const ok = status === "SUCCESS";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px]",
        ok
          ? "border-emerald-400/60 text-emerald-700 bg-emerald-100/80 dark:border-emerald-700/60 dark:text-emerald-300 dark:bg-emerald-950/40"
          : "border-rose-400/60 text-rose-700 bg-rose-100/80 dark:border-rose-700/60 dark:text-rose-300 dark:bg-rose-950/40",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          ok ? "bg-emerald-500" : "bg-rose-500",
        )}
      />
      {ok ? "Sucesso" : "Falha"}
    </span>
  );
}

function truncate(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) + "…" : value;
}

function parseFilters(
  sp: Record<string, string | string[] | undefined>,
): AuditLogFilters {
  const get = (k: string): string | undefined => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const action = get("action");
  const status = get("status");
  const entity = get("entity");
  const search = get("search");
  const startDate = get("startDate");
  const endDate = get("endDate");
  const page = Number(get("page") ?? "1");
  const pageSize = Number(get("pageSize") ?? "25");

  return {
    action: isAuditAction(action) ? action : undefined,
    status: isAuditStatus(status) ? status : undefined,
    entity: entity || undefined,
    search: search?.trim() || undefined,
    startDate,
    endDate,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 25,
  };
}

function isAuditAction(v: unknown): v is AuditAction {
  return v === "CREATE" || v === "UPDATE" || v === "DELETE";
}

function isAuditStatus(v: unknown): v is AuditStatus {
  return v === "SUCCESS" || v === "FAILED";
}
