import { requirePageCapability } from "@/lib/auth/require-role";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { WeightForm } from "./form";
import { DataTable } from "./data-table";
import { columns } from "./columns";

export default async function WeightsPage() {
  await requirePageCapability("settings.manage");
  const supabase = await createClient();

  const { data: weights, error } = await supabase
    .from("weights")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching weights:", error);
  }

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Pesos</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Gerencie os pesos dos seus produtos em kg.
          </p>
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full md:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Novo Peso
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Novo Peso</DialogTitle>
            </DialogHeader>
            <WeightForm />
          </DialogContent>
        </Dialog>
      </div>

      <DataTable columns={columns} data={weights || []} />
    </div>
  );
}
