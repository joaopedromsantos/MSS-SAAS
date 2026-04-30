"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  CalendarIcon,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FileType2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { markOrdersAsBilled } from "@/actions/finance";

import type { BillingOrder } from "./types";

type ExportFormat = "txt" | "xlsx" | "pdf";

interface CobrancaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedOrders: BillingOrder[];
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-PT");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function safeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, "_");
}

function joinUrls(urls: string[] | null | undefined): string {
  if (!urls || urls.length === 0) return "—";
  return urls.join(", ");
}

function buildTxt(orders: BillingOrder[], billedAt: Date): Blob {
  const clientName = orders[0]?.client?.name ?? "—";
  const lines: string[] = [];
  lines.push("MSS — COBRANÇA DE PEDIDOS");
  lines.push(`Cliente: ${clientName}`);
  lines.push(`Data: ${format(billedAt, "dd/MM/yyyy", { locale: ptBR })}`);
  lines.push(`Total de pedidos: ${orders.length}`);
  lines.push("");
  lines.push(
    [
      "DATA".padEnd(12),
      "CLIENTE".padEnd(30),
      "PESO".padEnd(8),
      "TIPO".padEnd(20),
      "OIC".padEnd(10),
      "QTD".padStart(8),
      "FOTOS",
    ].join(" | "),
  );
  lines.push("-".repeat(120));
  let totalQty = 0;
  for (const o of orders) {
    totalQty += o.quantity ?? 0;
    lines.push(
      [
        formatDate(o.order_date).padEnd(12),
        (o.client?.name ?? "—").slice(0, 30).padEnd(30),
        (o.weight?.name ?? "—").padEnd(8),
        (o.bag_type?.name ?? "—").slice(0, 20).padEnd(20),
        (o.oic ?? "—").slice(0, 10).padEnd(10),
        String(o.quantity ?? 0).padStart(8),
        joinUrls(o.production_photo_urls),
      ].join(" | "),
    );
  }
  lines.push("-".repeat(120));
  lines.push(`TOTAL: ${totalQty.toLocaleString("pt-BR")} sacas`);
  return new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
}

function escapeCsv(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function buildCsv(orders: BillingOrder[], billedAt: Date): Blob {
  const header = [
    "Data Cobrança",
    "Data Pedido",
    "Cliente",
    "Peso (kg)",
    "Tipo de Saca",
    "OIC",
    "Quantidade",
    "Entrega",
    "Fotos Sacaria",
  ];
  const rows = orders.map((o) =>
    [
      format(billedAt, "dd/MM/yyyy", { locale: ptBR }),
      formatDate(o.order_date),
      o.client?.name ?? "",
      o.weight?.name ?? "",
      o.bag_type?.name ?? "",
      o.oic ?? "",
      String(o.quantity ?? 0),
      formatDate(o.delivery_date),
      (o.production_photo_urls ?? []).join(", "),
    ]
      .map(escapeCsv)
      .join(";"),
  );
  const totalQty = orders.reduce((acc, o) => acc + (o.quantity ?? 0), 0);
  rows.push(
    ["", "", "", "", "", "TOTAL", String(totalQty), "", ""]
      .map(escapeCsv)
      .join(";"),
  );
  const csv = "﻿" + [header.join(";"), ...rows].join("\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPdfHtml(orders: BillingOrder[], billedAt: Date): string {
  const clientName = orders[0]?.client?.name ?? "—";
  const totalQty = orders.reduce((acc, o) => acc + (o.quantity ?? 0), 0);
  const rows = orders
    .map((o) => {
      const urls = o.production_photo_urls ?? [];
      const photoCell =
        urls.length === 0
          ? "—"
          : urls
              .map(
                (u) =>
                  `<a href="${escapeHtml(u)}" target="_blank" rel="noreferrer">
                     <img src="${escapeHtml(u)}" alt="Foto sacaria" class="thumb" />
                   </a>`,
              )
              .join(" ");
      return `
        <tr>
          <td>${formatDate(o.order_date)}</td>
          <td>${escapeHtml(o.client?.name ?? "—")}</td>
          <td>${escapeHtml(o.weight?.name ?? "—")}</td>
          <td>${escapeHtml(o.bag_type?.name ?? "—")}</td>
          <td>${escapeHtml(o.oic ?? "—")}</td>
          <td style="text-align:right">${(o.quantity ?? 0).toLocaleString("pt-BR")}</td>
          <td class="photo-cell">${photoCell}</td>
        </tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8" />
<title>Cobrança ${escapeHtml(clientName)}</title>
<style>
  body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; padding: 24px; color: #111; }
  h1 { margin: 0 0 4px; font-size: 18px; }
  .meta { color: #555; font-size: 12px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; vertical-align: middle; }
  th { background: #f4f4f5; }
  tfoot td { font-weight: bold; background: #fafafa; }
  .photo-cell { width: 200px; text-align: center; }
  .photo-cell a { display: inline-block; margin: 2px; }
  .thumb { max-width: 60px; max-height: 60px; object-fit: cover; border: 1px solid #e5e7eb; border-radius: 4px; background: #fafafa; }
  @media print { .no-print { display: none } body { padding: 0 } }
</style>
</head>
<body>
  <h1>MSS — Cobrança de Pedidos</h1>
  <div class="meta">
    Cliente: <strong>${escapeHtml(clientName)}</strong> · Data: ${format(billedAt, "dd/MM/yyyy", { locale: ptBR })} ·
    ${orders.length} pedido(s)
  </div>
  <table>
    <thead>
      <tr>
        <th>Data</th><th>Cliente</th><th>Peso</th>
        <th>Tipo de Saca</th><th>OIC</th><th>Qtd.</th><th>Foto</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="5" style="text-align:right">TOTAL</td>
        <td style="text-align:right">${totalQty.toLocaleString("pt-BR")}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <p class="no-print" style="margin-top:16px">
    <button onclick="window.print()">Imprimir / Salvar como PDF</button>
  </p>
</body>
</html>`;
}

function exportPdf(orders: BillingOrder[], billedAt: Date) {
  const html = buildPdfHtml(orders, billedAt);
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) {
    toast.error("Pop-up bloqueado. Permita pop-ups e tente novamente.");
    return false;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

export function CobrancaDialog({
  open,
  onOpenChange,
  selectedOrders,
}: CobrancaDialogProps) {
  const router = useRouter();
  const [billedAt, setBilledAt] = useState<Date>(() => new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [exported, setExported] = useState<Set<ExportFormat>>(new Set());
  const [isPending, startTransition] = useTransition();

  const clientName = selectedOrders[0]?.client?.name ?? "";
  const totalQty = selectedOrders.reduce(
    (acc, o) => acc + (o.quantity ?? 0),
    0,
  );

  function reset() {
    setBilledAt(new Date());
    setExported(new Set());
  }

  function handleClose(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  function markExported(fmt: ExportFormat) {
    setExported((prev) => {
      const copy = new Set(prev);
      copy.add(fmt);
      return copy;
    });
  }

  function handleExport(fmt: ExportFormat) {
    if (selectedOrders.length === 0) {
      toast.error("Nenhum pedido selecionado.");
      return;
    }

    const safeClient = safeFilename(clientName || "cobranca");
    const stamp = timestamp();

    if (fmt === "txt") {
      downloadBlob(
        buildTxt(selectedOrders, billedAt),
        `cobranca-${safeClient}-${stamp}.txt`,
      );
      markExported("txt");
      toast.success("Arquivo TXT gerado.");
    } else if (fmt === "xlsx") {
      downloadBlob(
        buildCsv(selectedOrders, billedAt),
        `cobranca-${safeClient}-${stamp}.csv`,
      );
      markExported("xlsx");
      toast.success("Planilha (CSV) gerada — abra no Excel.");
    } else if (fmt === "pdf") {
      const ok = exportPdf(selectedOrders, billedAt);
      if (ok) {
        markExported("pdf");
        toast.success("PDF aberto em nova aba — use Imprimir > Salvar PDF.");
      }
    }
  }

  function handleConfirmBilling() {
    if (exported.size === 0) {
      toast.error(
        "Exporte os dados (TXT, Excel ou PDF) antes de marcar como cobrado.",
      );
      return;
    }

    const ids = selectedOrders.map((o) => o.id);
    const billedAtIso = billedAt.toISOString();

    startTransition(async () => {
      try {
        const result = await markOrdersAsBilled(ids, billedAtIso);

        if (!result?.success) {
          toast.error(result?.error ?? "Falha ao marcar como cobrado.");
          return;
        }

        toast.success(`${ids.length} pedido(s) marcado(s) como cobrado(s).`);
        reset();
        onOpenChange(false);
        setTimeout(() => router.refresh(), 300);
      } catch (error) {
        console.error("[CobrancaDialog]", error);
        toast.error("Erro ao comunicar com o servidor. Tente novamente.");
      }
    });
  }

  const exportEnabled = selectedOrders.length > 0;
  const canConfirm = exported.size > 0 && exportEnabled;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Gerar Cobrança</DialogTitle>
          <DialogDescription>
            Exporte os dados em pelo menos um formato antes de marcar como
            cobrado.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resumo */}
          <div className="rounded-md border bg-muted/30 p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Empresa</span>
              <span className="font-medium">{clientName || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pedidos selecionados</span>
              <span className="font-medium">
                {selectedOrders.length.toLocaleString("pt-BR")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total de sacas</span>
              <span className="font-medium">
                {totalQty.toLocaleString("pt-BR")}
              </span>
            </div>
          </div>

          {/* Data da cobrança */}
          <div className="space-y-2">
            <Label>Data da Cobrança</Label>
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  disabled={isPending}
                  className={cn("w-full justify-start text-left font-normal")}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(billedAt, "dd/MM/yyyy", { locale: ptBR })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={billedAt}
                  onSelect={(date) => {
                    if (date) setBilledAt(date);
                    setCalendarOpen(false);
                  }}
                  locale={ptBR}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Exportar */}
          <div>
            <p className="text-sm font-medium mb-2">Exportar como</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Button
                type="button"
                variant={exported.has("txt") ? "default" : "outline"}
                onClick={() => handleExport("txt")}
                disabled={!exportEnabled || isPending}
                className="justify-start"
              >
                {exported.has("txt") ? (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                TXT
              </Button>
              <Button
                type="button"
                variant={exported.has("xlsx") ? "default" : "outline"}
                onClick={() => handleExport("xlsx")}
                disabled={!exportEnabled || isPending}
                className="justify-start"
              >
                {exported.has("xlsx") ? (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                ) : (
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                )}
                Excel
              </Button>
              <Button
                type="button"
                variant={exported.has("pdf") ? "default" : "outline"}
                onClick={() => handleExport("pdf")}
                disabled={!exportEnabled || isPending}
                className="justify-start"
              >
                {exported.has("pdf") ? (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                ) : (
                  <FileType2 className="mr-2 h-4 w-4" />
                )}
                PDF
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 inline-flex items-center gap-1">
              <Download className="h-3 w-3" />
              Exporte ao menos um formato — o botão de marcar como cobrado é
              liberado em seguida.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleClose(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmBilling}
              disabled={!canConfirm || isPending}
            >
              {isPending ? "A guardar..." : "Marcar como Cobrado"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
