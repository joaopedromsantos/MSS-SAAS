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
import { BagTypeForm } from "./form";
import { DataTable } from "./data-table";
import { columns } from "./columns";

export default async function BagTypesPage() {
  await requirePageCapability("settings.manage");
  const supabase = await createClient();

  const { data: bagTypes, error } = await supabase
    .from("bag_types")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching bag types:", error);
  }

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Tipos de Saca</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Gerencie os tipos de saca para seus pedidos.
          </p>
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full md:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Novo Tipo de Saca
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Novo Tipo de Saca</DialogTitle>
            </DialogHeader>
            <BagTypeForm />
          </DialogContent>
        </Dialog>
      </div>

      <DataTable columns={columns} data={bagTypes || []} />
    </div>
  );
}
