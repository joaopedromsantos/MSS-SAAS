import { fmtQty, formatDate, weightLabel } from "@/lib/export/shared";
import type { TableExportConfig } from "@/lib/export/table-export";
import type { ConsolidatedInventory } from "@/types/database";
import type { MovementWithDetails } from "./columns-movements";

export const consolidatedExport: TableExportConfig<ConsolidatedInventory> = {
  title: "Estoque",
  subtitle: "Saldo Consolidado",
  filename: "estoque-saldo-consolidado",
  columns: [
    { header: "Cliente", value: (r) => r.client_name },
    { header: "Peso", value: (r) => weightLabel(r.weight_name), pdfWidth: 30 },
    { header: "Tipo de Saca", value: (r) => r.bag_type_name },
    {
      header: "Saldo Atual",
      value: (r) => r.current_balance ?? 0,
      numeric: true,
      total: true,
      pdfWidth: 32,
    },
  ],
};

export const movementsExport: TableExportConfig<MovementWithDetails> = {
  title: "Estoque",
  subtitle: "Movimentações",
  filename: "estoque-movimentacoes",
  columns: [
    { header: "Data", value: (r) => formatDate(r.movement_date), pdfWidth: 22 },
    { header: "Tipo", value: (r) => (r.type === "IN" ? "Entrada" : "Saída"), pdfWidth: 20 },
    { header: "Cliente", value: (r) => r.client?.name },
    { header: "Peso", value: (r) => weightLabel(r.weight?.name), pdfWidth: 18 },
    { header: "Tipo de Saca", value: (r) => r.bag_type?.name },
    { header: "Qtd.", value: (r) => r.quantity ?? 0, numeric: true, pdfWidth: 20 },
    { header: "NF", value: (r) => r.invoice, pdfWidth: 22 },
    { header: "Observações", value: (r) => r.observations },
  ],
  summaryLines: (rows) => {
    const sum = (t: "IN" | "OUT") =>
      rows.filter((r) => r.type === t).reduce((a, r) => a + (r.quantity ?? 0), 0);
    const entradas = sum("IN");
    const saidas = sum("OUT");
    return [
      { label: "Entradas", value: fmtQty(entradas) },
      { label: "Saídas", value: fmtQty(saidas) },
      { label: "Entradas − Saídas", value: fmtQty(entradas - saidas) },
    ];
  },
};
