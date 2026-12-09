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
  Loader2,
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
import {
  buildCsv,
  buildTxt,
  downloadBlob,
  buildPdf,
  safeFilename,
  summarizeByCombination,
  timestamp,
} from "./cobranca-export";

type ExportFormat = "txt" | "xlsx" | "pdf";

interface CobrancaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedOrders: BillingOrder[];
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
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [isPending, startTransition] = useTransition();

  const clientName = selectedOrders[0]?.client?.name ?? "";
  const totalQty = selectedOrders.reduce(
    (acc, o) => acc + (o.quantity ?? 0),
    0,
  );
  const combinations = summarizeByCombination(selectedOrders);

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

  async function handleExport(fmt: ExportFormat) {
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
      const toastId = toast.loading("Gerando PDF com as fotos...");
      setGeneratingPdf(true);
      try {
        const blob = await buildPdf(selectedOrders, billedAt, window.location.origin);
        downloadBlob(blob, `cobranca-${safeClient}-${stamp}.pdf`);
        markExported("pdf");
        toast.success("PDF gerado.", { id: toastId });
      } catch (err) {
        console.error(err);
        toast.error("Não foi possível gerar o PDF.", { id: toastId });
      } finally {
        setGeneratingPdf(false);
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
            {combinations.length > 1 &&
              combinations.map((c) => (
                <div key={c.label} className="flex justify-between pl-3">
                  <span className="text-muted-foreground">{c.label}</span>
                  <span>{c.quantity.toLocaleString("pt-BR")}</span>
                </div>
              ))}
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {combinations.length === 1
                  ? `Total de sacas (${combinations[0].label})`
                  : "Total de sacas"}
              </span>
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
                disabled={!exportEnabled || isPending || generatingPdf}
                className="justify-start"
              >
                {generatingPdf ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : exported.has("pdf") ? (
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
              {isPending ? "Salvando..." : "Marcar como Cobrado"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
