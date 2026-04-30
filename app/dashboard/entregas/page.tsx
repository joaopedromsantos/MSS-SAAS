import { Truck, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { EntregasTabs } from "./entregas-tabs";
import type { DeliveryOrder } from "./columns-entregas";
import { unstable_noStore as noStore } from "next/cache";
import { Suspense } from "react";

function isOverdue(order: DeliveryOrder, now: Date): boolean {
  if (order.delivered_at) return false;
  if (!order.delivery_date) return false;
  const expected = new Date(order.delivery_date);
  if (Number.isNaN(expected.getTime())) return false;
  expected.setHours(23, 59, 59, 999);
  return expected.getTime() < now.getTime();
}

export default async function EntregasPage() {
  noStore();
  const supabase = await createClient();

  const [ordersRes, clientsRes, weightsRes, bagTypesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `*, client:clients(id, name), weight:weights(id, name), bag_type:bag_types(id, name)`,
      )
      .eq("production_status", "COMPLETED")
      .order("delivery_date", { ascending: true, nullsFirst: false }),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("weights").select("id, name").order("name"),
    supabase.from("bag_types").select("id, name").order("name"),
  ]);

  const orders = (ordersRes.data ?? []) as unknown as DeliveryOrder[];
  const clients = clientsRes.data ?? [];
  const weights = weightsRes.data ?? [];
  const bagTypes = bagTypesRes.data ?? [];

  const now = new Date();
  const pending = orders.filter(
    (o) => !o.delivered_at && !isOverdue(o, now),
  );
  const overdue = orders.filter((o) => isOverdue(o, now));
  const delivered = orders.filter((o) => !!o.delivered_at);

  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <div className="w-full px-4 py-10 md:container md:mx-auto space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Entregas
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Logística e acompanhamento das entregas de pedidos concluídos.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total
              </CardTitle>
              <Truck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {orders.length.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pendentes
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-amber-600">
                {pending.length.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Atrasadas
              </CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-red-600">
                {overdue.length.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Entregues
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600">
                {delivered.length.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>
        </div>

        <EntregasTabs
          pending={pending}
          overdue={overdue}
          delivered={delivered}
          lookup={{ clients, weights, bagTypes }}
        />
      </div>
    </Suspense>
  );
}
