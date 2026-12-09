"use client";

import { useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileType2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { downloadBlob, safeFilename, timestamp } from "@/lib/export/shared";
import {
  buildTableCsv,
  buildTablePdf,
  buildTableTxt,
  type ExportFormat,
  type TableExportConfig,
} from "@/lib/export/table-export";

interface ExportMenuProps<T> {
  config: TableExportConfig<T>;
  /** Linhas a exportar: todas as que passam nos filtros (todas as páginas). */
  getRows: () => T[];
  /** Filtros ativos já descritos, ex.: ["Cliente: Cooxupé"]. */
  getFilters?: () => string[];
  className?: string;
}

export function ExportMenu<T>({
  config,
  getRows,
  getFilters,
  className,
}: ExportMenuProps<T>) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  async function handleExport(fmt: ExportFormat) {
    const rows = getRows();
    if (rows.length === 0) {
      toast.error("Nenhum registro para exportar com os filtros atuais.");
      return;
    }
    const ctx = {
      filters: getFilters?.() ?? [],
      generatedAt: new Date(),
      origin: window.location.origin,
    };
    const name = `${safeFilename(config.filename)}-${timestamp()}`;
    setBusy(fmt);
    const toastId =
      fmt === "pdf" ? toast.loading("Gerando PDF...") : undefined;
    try {
      if (fmt === "txt") {
        downloadBlob(buildTableTxt(config, rows, ctx), `${name}.txt`);
      } else if (fmt === "csv") {
        downloadBlob(buildTableCsv(config, rows), `${name}.csv`);
      } else {
        downloadBlob(await buildTablePdf(config, rows, ctx), `${name}.pdf`);
      }
      toast.success(
        `${fmt.toUpperCase()} gerado com ${rows.length} registro(s).`,
        toastId ? { id: toastId } : undefined,
      );
    } catch (err) {
      console.error(err);
      toast.error(
        "Não foi possível exportar.",
        toastId ? { id: toastId } : undefined,
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={className ?? "h-8 gap-1.5"}
          disabled={busy !== null}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
          Exporta todas as linhas filtradas
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => handleExport("txt")}
        >
          <FileText className="h-4 w-4" />
          TXT
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => handleExport("csv")}
        >
          <FileSpreadsheet className="h-4 w-4" />
          CSV (Excel)
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => handleExport("pdf")}
        >
          <FileType2 className="h-4 w-4" />
          PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
