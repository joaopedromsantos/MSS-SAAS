import { FileImage, Image as ImageIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { unstable_noStore as noStore } from "next/cache";
import { Suspense } from "react";

import { FotosArtesTabs } from "./fotos-artes-tabs";
import type { GalleryItem } from "./types";

type OrderRow = {
  id: string;
  order_date: string;
  oic: string | null;
  quantity: number;
  artwork_url: string | null;
  production_photo_url: string | null;
  client: { id: string; name: string } | null;
  weight: { id: string; name: string } | null;
  bag_type: { id: string; name: string } | null;
};

function toGalleryItem(
  row: OrderRow,
  url: string,
  suffix: string,
): GalleryItem {
  return {
    id: `${row.id}-${suffix}`,
    url,
    order_date: row.order_date,
    client_name: row.client?.name ?? "—",
    weight_name: row.weight?.name ?? "—",
    bag_type_name: row.bag_type?.name ?? "—",
    oic: row.oic,
    quantity: row.quantity ?? 0,
  };
}

export default async function FotosArtesPage() {
  noStore();
  const supabase = await createClient();

  const [ordersRes, clientsRes, weightsRes, bagTypesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        `id, order_date, oic, quantity, artwork_url, production_photo_url,
         client:clients(id, name), weight:weights(id, name), bag_type:bag_types(id, name)`,
      )
      .or("artwork_url.not.is.null,production_photo_url.not.is.null")
      .order("order_date", { ascending: false }),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("weights").select("id, name").order("name"),
    supabase.from("bag_types").select("id, name").order("name"),
  ]);

  const orders = (ordersRes.data ?? []) as unknown as OrderRow[];

  const fotos: GalleryItem[] = orders
    .filter((o) => !!o.production_photo_url)
    .map((o) => toGalleryItem(o, o.production_photo_url!, "foto"));

  const artes: GalleryItem[] = orders
    .filter((o) => !!o.artwork_url)
    .map((o) => toGalleryItem(o, o.artwork_url!, "arte"));

  const lookup = {
    clients: clientsRes.data ?? [],
    weights: weightsRes.data ?? [],
    bagTypes: bagTypesRes.data ?? [],
  };

  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <div className="w-full px-4 py-10 md:container md:mx-auto space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Fotos e Artes
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Galeria de fotos das sacarias prontas e das artes enviadas pelos
            clientes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Fotos de sacarias
              </CardTitle>
              <ImageIcon className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-600">
                {fotos.length.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-muted-foreground">
                pedidos com foto da produção
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Artes enviadas
              </CardTitle>
              <FileImage className="h-4 w-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-purple-600">
                {artes.length.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-muted-foreground">
                pedidos com arquivo de arte
              </p>
            </CardContent>
          </Card>
        </div>

        <FotosArtesTabs fotos={fotos} artes={artes} lookup={lookup} />
      </div>
    </Suspense>
  );
}
