import {
  Plus,
  ClipboardList,
  Clock,
  CheckCircle2,
  Receipt,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { OrderForm } from "./order-form";
import { PedidosTabs } from "./pedidos-tabs";
import type { OrderWithDetails } from "./columns-orders";
import { unstable_noStore as noStore } from "next/cache";
import { Suspense } from "react";

export default async function PedidosPage() {
  noStore();
  const supabase = await createClient();

  const [ordersRes, clientsRes, weightsRes, bagTypesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `*, client:clients(id, name), weight:weights(id, name), bag_type:bag_types(id, name)`,
      )
      .order("order_date", { ascending: false }),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("weights").select("id, name").order("name"),
    supabase.from("bag_types").select("id, name").order("name"),
  ]);

  const orders = (ordersRes.data ?? []) as OrderWithDetails[];
  const clients = clientsRes.data ?? [];
  const weights = weightsRes.data ?? [];
  const bagTypes = bagTypesRes.data ?? [];

  const totalOrders = orders.length;
  const pendingOrders = orders.filter(
    (o) => o.production_status === "PENDING",
  ).length;
  const completedOrders = orders.filter(
    (o) => o.production_status === "COMPLETED",
  ).length;
  const billedOrders = orders.filter((o) => o.is_billed).length;

  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <div className="w-full px-4 py-10 md:container md:mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Pedidos
            </h1>
            <p className="text-sm md:text-base text-muted-foreground">
              Gestão de ordens de serviço e produção.
            </p>
          </div>

          <Dialog>
            <DialogTrigger asChild>
              <Button className="w-full md:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                Novo Pedido
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Criar Pedido</DialogTitle>
              </DialogHeader>
              <OrderForm
                clients={clients}
                weights={weights}
                bagTypes={bagTypes}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total
              </CardTitle>
              <ClipboardList className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {totalOrders.toLocaleString("pt-BR")}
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
                {pendingOrders.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Concluídos
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600">
                {completedOrders.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Faturados
              </CardTitle>
              <Receipt className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-600">
                {billedOrders.toLocaleString("pt-BR")}
              </p>
            </CardContent>
          </Card>
        </div>

        <PedidosTabs orders={orders} lookup={{ clients, weights, bagTypes }} />
      </div>
    </Suspense>
  );
}
