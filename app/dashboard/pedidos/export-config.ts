import { orderCombinationSummary } from "@/lib/export/order-summary";
import { formatDate, weightLabel } from "@/lib/export/shared";
import type { ExportColumn, TableExportConfig } from "@/lib/export/table-export";
import type { OrderWithDetails } from "./columns-orders";

export type PedidosTab = "all" | "pending" | "completed";

const SUBTITLES: Record<PedidosTab, string> = {
  pending: "Pedidos Pendentes",
  completed: "Pedidos Concluídos",
  all: "Todos os Pedidos",
};

export function pedidosExport(tab: PedidosTab): TableExportConfig<OrderWithDetails> {
  const columns: ExportColumn<OrderWithDetails>[] = [
    { header: "Data", value: (r) => formatDate(r.order_date), pdfWidth: 21 },
    { header: "Entrega prev.", value: (r) => formatDate(r.delivery_date), pdfWidth: 23 },
    { header: "Cliente", value: (r) => r.client?.name },
    { header: "Peso", value: (r) => weightLabel(r.weight?.name), pdfWidth: 17 },
    { header: "Tipo de Saca", value: (r) => r.bag_type?.name },
    { header: "OIC", value: (r) => r.oic, pdfWidth: 30 },
    { header: "Qtd.", value: (r) => r.quantity ?? 0, numeric: true, total: true, pdfWidth: 18 },
  ];
  if (tab === "all") {
    columns.push({
      header: "Produção",
      value: (r) => (r.production_status === "COMPLETED" ? "Concluído" : "Pendente"),
      pdfWidth: 22,
    });
  }
  if (tab !== "pending") {
    columns.push({
      header: "Concluído em",
      value: (r) => formatDate(r.production_completed_at),
      pdfWidth: 24,
    });
  }
  columns.push(
    { header: "Entregue em", value: (r) => formatDate(r.delivered_at), pdfWidth: 23 },
    { header: "Cobrança", value: (r) => (r.is_billed ? "Cobrado" : "Pendente"), pdfWidth: 21 },
  );
  return {
    title: "Pedidos",
    subtitle: SUBTITLES[tab],
    filename: `pedidos-${tab === "pending" ? "pendentes" : tab === "completed" ? "concluidos" : "todos"}`,
    columns,
    summary: orderCombinationSummary<OrderWithDetails>(),
  };
}
