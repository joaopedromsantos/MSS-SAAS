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
import { ClientForm } from "./form";
import { DataTable } from "./data-table";
import { columns } from "./columns";

export default async function ClientsPage() {
  await requirePageCapability("settings.manage");
  const supabase = await createClient();

  // Busca os dados diretamente do banco no servidor (Server Component)
  const { data: clients, error } = await supabase
    .from("clients")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching clients:", error);
    // Aqui você pode renderizar um componente de erro amigável
  }

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Clientes</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Gerencie as empresas clientes.
          </p>
        </div>

        {/* Botão de Criar Novo Cliente abrindo o Modal */}
        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full md:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Novo Cliente
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo Cliente</DialogTitle>
            </DialogHeader>
            <ClientForm />
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabela Completa */}
      <DataTable columns={columns} data={clients || []} />
    </div>
  );
}
