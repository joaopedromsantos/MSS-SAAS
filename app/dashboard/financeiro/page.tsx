import { requirePageCapability } from "@/lib/auth/require-role";
import { DollarSign, FileCheck2, Hourglass } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { FinanceiroTabs } from "./financeiro-tabs";
import type { BillingOrder } from "./types";

export default async function FinanceiroPage() {
  await requirePageCapability("finance.manage");
  const supabase = await createClient();

  const [ordersRes, clientsRes, weightsRes, bagTypesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `*, client:clients(id, name, logo_url), weight:weights(id, name), bag_type:bag_types(id, name)`,
      )
      .is("deleted_at", null)
      .eq("production_status", "COMPLETED")
      .order("order_date", { ascending: false }),
    supabase.from("clients").select("id, name").is("deleted_at", null).order("name"),
    supabase.from("weights").select("id, name").is("deleted_at", null).order("name"),
    supabase.from("bag_types").select("id, name").is("deleted_at", null).order("name"),
  ]);

  const orders = (ordersRes.data ?? []) as unknown as BillingOrder[];
  const clients = clientsRes.data ?? [];
  const weights = weightsRes.data ?? [];
  const bagTypes = bagTypesRes.data ?? [];

  const pending = orders.filter((o) => !o.is_billed);
  const billed = orders.filter((o) => o.is_billed);

  const pendingQty = pending.reduce((acc, o) => acc + (o.quantity ?? 0), 0);
  const billedQty = billed.reduce((acc, o) => acc + (o.quantity ?? 0), 0);

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Financeiro
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Geração de cobranças e acompanhamento de faturamento.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pedidos a cobrar
              </CardTitle>
              <Hourglass className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-amber-600">
                {pending.length.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-muted-foreground">
                {pendingQty.toLocaleString("pt-BR")} sacas
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Cobranças emitidas
              </CardTitle>
              <FileCheck2 className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-600">
                {billed.length.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-muted-foreground">
                {billedQty.toLocaleString("pt-BR")} sacas
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total concluído
              </CardTitle>
              <DollarSign className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600">
                {orders.length.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-muted-foreground">
                {(pendingQty + billedQty).toLocaleString("pt-BR")} sacas
              </p>
            </CardContent>
          </Card>
        </div>

        <FinanceiroTabs
          pending={pending}
          billed={billed}
          lookup={{ clients, weights, bagTypes }}
        />
      </div>
  );
}
