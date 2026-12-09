import { summarizeByCombination } from "@/app/dashboard/financeiro/cobranca-export";
import { fmtQty } from "./shared";
import type { TableExportConfig } from "./table-export";

type OrderLike = {
  quantity: number | null;
  bag_type: { name: string } | null;
  weight: { name: string } | null;
};

/** Resumo "Tipo de Saca / Peso" — só combinações que existem nas linhas. */
export function orderCombinationSummary<T extends OrderLike>(): NonNullable<
  TableExportConfig<T>["summary"]
> {
  return (rows) => {
    const combos = summarizeByCombination(rows);
    if (combos.length === 0) return null;
    const totalQty = combos.reduce((a, c) => a + c.quantity, 0);
    const totalOrders = combos.reduce((a, c) => a + c.orders, 0);
    return {
      title: "Resumo por tipo",
      headers: ["Tipo de Saca / Peso", "Pedidos", "Qtd."],
      rows: [
        ...combos.map((c) => [c.label, String(c.orders), fmtQty(c.quantity)]),
        ["TOTAL", String(totalOrders), fmtQty(totalQty)],
      ],
    };
  };
}
