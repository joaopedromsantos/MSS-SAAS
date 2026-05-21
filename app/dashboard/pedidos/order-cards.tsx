"use client";

import { User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { OrderActions, type OrderWithDetails, type LookupData } from "./columns-orders";
import type { RoleType } from "@/types/database";

interface OrderCardsProps {
  orders: OrderWithDetails[];
  lookup: LookupData;
  role: RoleType;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-PT");
}

export function OrderCards({ orders, lookup, role }: OrderCardsProps) {
  if (orders.length === 0) {
    return (
      <div className="rounded-md border bg-card p-12 text-center text-muted-foreground text-sm">
        Nenhum pedido encontrado.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {orders.map((order) => {
        const logoUrl = order.client?.logo_url;
        const clientName = order.client?.name ?? "—";
        const isCompleted = order.production_status === "COMPLETED";

        return (
          <div
            key={order.id}
            className="rounded-lg border bg-card shadow-sm hover:border-primary hover:shadow-md transition-all"
          >
            {/* Header: logo + name on left, OIC bold on right, actions top-right */}
            <div className="flex items-start gap-3 p-4 border-b">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={clientName}
                  className="h-10 w-10 rounded-full object-cover border bg-muted flex-shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="h-10 w-10 rounded-full border bg-muted flex items-center justify-center flex-shrink-0">
                  <User className="h-5 w-5 text-muted-foreground" />
                </div>
              )}

              <p className="font-semibold text-sm truncate flex-1 pt-0.5">
                {clientName}
              </p>

              {/* OIC — most important field, prominent on the right */}
              {order.oic ? (
                <div className="text-right flex-shrink-0 min-w-0 max-w-[40%]">
                  <p className="text-base font-bold leading-tight truncate">
                    {order.oic}
                  </p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    OIC
                  </p>
                </div>
              ) : (
                <div className="flex-shrink-0 w-4" />
              )}

              {/* Actions dropdown */}
              <div className="flex-shrink-0 -mt-1 -mr-2">
                <OrderActions order={order} lookup={lookup} role={role} />
              </div>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline" className="text-xs font-normal">
                  {order.weight?.name ?? "—"} kg
                </Badge>
                <Badge variant="outline" className="text-xs font-normal">
                  {order.bag_type?.name ?? "—"}
                </Badge>
                <Badge
                  variant="outline"
                  className="text-xs font-semibold bg-muted"
                >
                  {(order.quantity ?? 0).toLocaleString("pt-BR")} sacas
                </Badge>
              </div>

              <div className="text-xs text-muted-foreground">
                <span>Pedido: {formatDate(order.order_date)}</span>
                {order.delivery_date && (
                  <span className="ml-3">
                    Entrega: {formatDate(order.delivery_date)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge
                  variant="outline"
                  className={
                    isCompleted
                      ? "border-green-500 bg-green-50 text-green-700 text-xs"
                      : "border-amber-400 bg-amber-50 text-amber-700 text-xs"
                  }
                >
                  {isCompleted ? "Concluído" : "Pendente"}
                </Badge>
                <Badge
                  variant="outline"
                  className={
                    order.is_billed
                      ? "border-blue-500 bg-blue-50 text-blue-700 text-xs"
                      : "border-gray-300 bg-gray-50 text-gray-600 text-xs"
                  }
                >
                  {order.is_billed ? "Faturado" : "Em aberto"}
                </Badge>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
