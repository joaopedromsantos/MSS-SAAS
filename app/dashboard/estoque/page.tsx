import { requirePageCapability } from "@/lib/auth/require-role";
import { Plus, TrendingUp, TrendingDown, Package } from "lucide-react";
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
import { MovementForm } from "./movement-form";
import { EstoqueTabs } from "./estoque-tabs";
import type { ConsolidatedInventory } from "@/types/database";
import type { MovementWithDetails } from "./columns-movements";

export default async function EstoquePage() {
  await requirePageCapability("inventory.manage");
  const supabase = await createClient();

  const [consolidatedRes, movementsRes, clientsRes, weightsRes, bagTypesRes] =
    await Promise.all([
      supabase
        .from("consolidated_inventory")
        .select("*")
        .order("client_name", { ascending: true }),
      supabase
        .from("inventory_movements")
        .select(
          `*, client:clients(id, name), weight:weights(id, name), bag_type:bag_types(id, name)`,
        )
        .is("deleted_at", null)
        .order("movement_date", { ascending: false }),
      supabase.from("clients").select("id, name").is("deleted_at", null).order("name"),
      supabase.from("weights").select("id, name").is("deleted_at", null).order("name"),
      supabase.from("bag_types").select("id, name").is("deleted_at", null).order("name"),
    ]);

  const consolidated = (consolidatedRes.data ?? []) as ConsolidatedInventory[];
  const movements = (movementsRes.data ?? []) as MovementWithDetails[];
  const clients = clientsRes.data ?? [];
  const weights = weightsRes.data ?? [];
  const bagTypes = bagTypesRes.data ?? [];

  const totalIn = consolidated.reduce(
    (acc, row) => acc + (row.total_in ?? 0),
    0,
  );
  const totalOut = consolidated.reduce(
    (acc, row) => acc + (row.total_out ?? 0),
    0,
  );
  const totalBalance = consolidated.reduce(
    (acc, row) => acc + (row.current_balance ?? 0),
    0,
  );

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Estoque
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Saldo consolidado e movimentações de sacarias.
          </p>
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full md:w-auto">
              <Plus className="mr-2 h-4 w-4" />
              Nova Movimentação
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Registar Movimentação</DialogTitle>
            </DialogHeader>
            <MovementForm
              clients={clients}
              weights={weights}
              bagTypes={bagTypes}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Entradas
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">
              {totalIn.toLocaleString("pt-BR")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Saídas
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-600">
              {totalOut.toLocaleString("pt-BR")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Saldo Total
            </CardTitle>
            <Package className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <p
              className={`text-2xl font-bold ${
                totalBalance >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {totalBalance.toLocaleString("pt-BR")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs: Saldo Consolidado | Movimentações */}
      <EstoqueTabs
        consolidated={consolidated}
        movements={movements}
        lookup={{ clients, weights, bagTypes }}
      />
    </div>
  );
}
