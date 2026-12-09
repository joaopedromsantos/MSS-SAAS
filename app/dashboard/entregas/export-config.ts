import { orderCombinationSummary } from "@/lib/export/order-summary";
import { formatDate, weightLabel } from "@/lib/export/shared";
import type { ExportColumn, TableExportConfig } from "@/lib/export/table-export";
import type { DeliveryOrder } from "./columns-entregas";

export type EntregasTab = "pending" | "overdue" | "delivered";

const SUBTITLES: Record<EntregasTab, string> = {
  pending: "Entregas Pendentes",
  overdue: "Entregas Atrasadas",
  delivered: "Entregas Realizadas",
};

/** Dias entre a entrega prevista e hoje (só para atrasadas). */
function daysLate(value: string | null): number | null {
  if (!value) return null;
  const due = new Date(value);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  const a = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const b = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function entregasExport(tab: EntregasTab): TableExportConfig<DeliveryOrder> {
  const columns: ExportColumn<DeliveryOrder>[] = [
    { header: "Data Pedido", value: (r) => formatDate(r.order_date), pdfWidth: 22 },
    { header: "Cliente", value: (r) => r.client?.name },
    { header: "Peso", value: (r) => weightLabel(r.weight?.name), pdfWidth: 17 },
    { header: "Tipo de Saca", value: (r) => r.bag_type?.name },
    { header: "OIC", value: (r) => r.oic, pdfWidth: 30 },
    { header: "Qtd.", value: (r) => r.quantity ?? 0, numeric: true, total: true, pdfWidth: 18 },
    { header: "Entrega prev.", value: (r) => formatDate(r.delivery_date), pdfWidth: 24 },
  ];
  if (tab === "overdue") {
    columns.push({ header: "Dias de atraso", value: (r) => daysLate(r.delivery_date), numeric: true, pdfWidth: 26 });
  }
  if (tab === "delivered") {
    columns.push({ header: "Entregue em", value: (r) => formatDate(r.delivered_at), pdfWidth: 24 });
  } else {
    columns.push({
      header: "Produção",
      value: (r) => (r.production_status === "COMPLETED" ? "Concluído" : "Pendente"),
      pdfWidth: 22,
    });
  }
  return {
    title: "Entregas",
    subtitle: SUBTITLES[tab],
    filename: `entregas-${tab === "pending" ? "pendentes" : tab === "overdue" ? "atrasadas" : "entregues"}`,
    columns,
    summary: orderCombinationSummary<DeliveryOrder>(),
  };
}
