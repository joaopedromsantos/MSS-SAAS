"use client";

import { useRef, useState, useTransition } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  Camera,
  Eye,
  MoreHorizontal,
  Pencil,
  Trash,
  ArrowUpDown,
  CheckCircle2,
  FileImage,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import {
  deleteOrder,
  reopenProduction,
  updateProductionPhotos,
} from "@/actions/orders";
import { useConfirm } from "@/components/confirm-provider";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image-compression";
import { can } from "@/lib/auth/can";
import type { RoleType } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OrderForm } from "./order-form";
import { ProductionForm } from "./production-form";

export type OrderWithDetails = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  oic: string | null;
  quantity: number;
  order_date: string;
  delivery_date: string | null;
  is_billed: boolean;
  billed_nf: string | null;
  billed_at: string | null;
  email: string | null;
  notes: string | null;
  artwork_urls: string[];
  production_photo_urls: string[];
  production_status: "PENDING" | "COMPLETED";
  production_completed_at?: string | null;
  delivered_at?: string | null;
  client: { id: string; name: string; logo_url?: string | null } | null;
  weight: { id: string; name: string } | null;
  bag_type: { id: string; name: string } | null;
};

export type LookupData = {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
};

const STORAGE_BUCKET = "anexos_pedidos";

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(url);
}

function OrderViewModal({
  order,
  canEditPhotos,
}: {
  order: OrderWithDetails;
  canEditPhotos: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const fmt = (v: string | null | undefined) =>
    v ? new Date(v).toLocaleDateString("pt-BR") : "—";

  const [photoUrls, setPhotoUrls] = useState<string[]>(
    order.production_photo_urls ?? [],
  );
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  async function uploadAndSave(files: FileList) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploading(true);
    try {
      const supabase = createBrowserClient();
      const uploaded: string[] = [];
      for (const file of list) {
        const compressed = await compressImage(file);
        const ext = (compressed.name.split(".").pop() ?? "jpg").toLowerCase();
        const path = `producao/${order.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(path, compressed, { cacheControl: "3600", upsert: false, contentType: compressed.type });
        if (error) { toast.error(`Erro: ${error.message}`); continue; }
        const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
        if (pub?.publicUrl) uploaded.push(pub.publicUrl);
      }
      if (uploaded.length > 0) {
        const merged = [...photoUrls, ...uploaded];
        const result = await updateProductionPhotos(order.id, merged);
        if (result.success === false) {
          toast.error(result.error);
        } else {
          setPhotoUrls(merged);
          router.refresh();
          toast.success(uploaded.length === 1 ? "Foto adicionada!" : `${uploaded.length} fotos adicionadas!`);
        }
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  }

  async function removePhoto(url: string, idx: number) {
    const ok = await confirm({
      title: "Remover esta foto do pedido?",
      description:
        "A foto deixa de aparecer no pedido, nas exportações e em Fotos e Artes.",
      details: [
        { label: "Pedido", value: order.oic ? `OIC ${order.oic}` : order.client?.name ?? "—" },
        { label: "Foto", value: `${idx + 1} de ${photoUrls.length}` },
      ],
      confirmLabel: "Remover foto",
    });
    if (!ok) return;
    const next = photoUrls.filter((u) => u !== url);
    setIsUploading(true);
    try {
      const result = await updateProductionPhotos(order.id, next);
      if (result.success === false) {
        toast.error(result.error ?? "Não foi possível remover a foto.");
        return;
      }
      setPhotoUrls(next);
      router.refresh();
      toast.success("Foto removida do pedido.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div>
          <dt className="text-muted-foreground text-xs">Data do Pedido</dt>
          <dd className="font-medium">{fmt(order.order_date)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Data de Entrega</dt>
          <dd className="font-medium">{fmt(order.delivery_date)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Cliente</dt>
          <dd className="font-medium">{order.client?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">OIC</dt>
          <dd className="font-medium">{order.oic ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Peso (kg)</dt>
          <dd className="font-medium">{order.weight?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Tipo de Saca</dt>
          <dd className="font-medium">{order.bag_type?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Quantidade</dt>
          <dd className="font-medium">
            {(order.quantity ?? 0).toLocaleString("pt-BR")}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Produção</dt>
          <dd>
            <Badge
              variant="outline"
              className={
                order.production_status === "COMPLETED"
                  ? "border-green-500 bg-green-50 text-green-700 font-medium"
                  : "border-amber-400 bg-amber-50 text-amber-700 font-medium"
              }
            >
              {order.production_status === "COMPLETED" ? "Concluído" : "Pendente"}
            </Badge>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Cobrança</dt>
          <dd>
            <Badge
              variant="outline"
              className={
                order.is_billed
                  ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                  : "border-gray-300 bg-gray-50 text-gray-600 font-medium"
              }
            >
              {order.is_billed ? "Faturado" : "Em aberto"}
            </Badge>
          </dd>
        </div>
        {order.is_billed && (
          <div>
            <dt className="text-muted-foreground text-xs">NF</dt>
            <dd className="font-medium">{order.billed_nf ?? "—"}</dd>
          </div>
        )}
        <div className="col-span-2">
          <dt className="text-muted-foreground text-xs">Email</dt>
          <dd className="font-medium">{order.email ?? "—"}</dd>
        </div>
        {order.notes && (
          <div className="col-span-2">
            <dt className="text-muted-foreground text-xs">Observações</dt>
            <dd className="font-medium whitespace-pre-wrap">{order.notes}</dd>
          </div>
        )}
      </dl>

      {order.artwork_urls.length > 0 && (
        <div className="space-y-1 pt-2 border-t">
          <p className="text-muted-foreground text-xs">Artes ({order.artwork_urls.length})</p>
          <div className="flex flex-col gap-1">
            {order.artwork_urls.map((url, idx) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline text-xs"
              >
                <FileImage className="h-3.5 w-3.5" />
                Abrir arte {idx + 1}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Fotos de produção com thumbnails + upload */}
      <div className="space-y-2 pt-2 border-t">
        <p className="text-muted-foreground text-xs font-medium">
          Fotos da produção ({photoUrls.length})
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && uploadAndSave(e.target.files)}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => e.target.files && uploadAndSave(e.target.files)}
        />

        {photoUrls.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {photoUrls.map((url, idx) => (
              <div key={url} className="relative group">
              {canEditPhotos && (
                <button
                  type="button"
                  onClick={() => removePhoto(url, idx)}
                  disabled={isUploading}
                  className="absolute right-1 top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-destructive disabled:opacity-50"
                  aria-label={`Remover foto ${idx + 1}`}
                  title="Remover foto"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                title={`Foto ${idx + 1}`}
              >
                {isImageUrl(url) ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={url}
                    alt={`Foto da produção ${idx + 1}`}
                    className="h-20 w-full rounded border bg-muted object-cover"
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <div className="h-20 w-full rounded border bg-muted flex items-center justify-center">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
              </a>
              </div>
            ))}
          </div>
        )}

        {canEditPhotos && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-3.5 w-3.5" />
            {isUploading ? "Enviando..." : "Adicionar foto"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera className="mr-2 h-3.5 w-3.5" />
            Tirar foto
          </Button>
        </div>
        )}
      </div>
    </div>
  );
}

export const OrderActions = ({
  order,
  lookup,
  role,
}: {
  order: OrderWithDetails;
  lookup: LookupData;
  role: RoleType;
}) => {
  const router = useRouter();
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isProductionOpen, setIsProductionOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const canEdit = can(role, "orders.edit");
  const canDelete = can(role, "orders.delete");
  const canProduce = can(role, "orders.production");

  const confirm = useConfirm();
  const orderDetails = [
    { label: "Cliente", value: order.client?.name ?? "—" },
    { label: "OIC", value: order.oic ?? "—" },
    {
      label: "Saca",
      value: `${order.bag_type?.name ?? "—"} · ${order.weight?.name ?? "—"} kg`,
    },
    { label: "Quantidade", value: (order.quantity ?? 0).toLocaleString("pt-BR") },
  ];

  const handleDelete = async () => {
    if (order.is_billed) {
      toast.error(
        "Pedido já cobrado. Volte a cobrança para pendente no Financeiro antes de excluir.",
      );
      return;
    }
    const ok = await confirm({
      title: "Excluir pedido?",
      description:
        "O pedido vai para a Lixeira e a quantidade volta para o estoque. Um administrador pode restaurá-lo depois.",
      details: orderDetails,
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteOrder(order.id);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Pedido enviado para a Lixeira.");
      router.refresh();
    });
  };

  const handleReopen = async () => {
    const ok = await confirm({
      title: "Reabrir produção?",
      description:
        "O pedido volta para \"Pendente\" e a data de conclusão é apagada. As fotos são mantidas.",
      details: orderDetails,
      confirmLabel: "Reabrir produção",
      variant: "default",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await reopenProduction(order.id);
      if (!result.success) {
        toast.error(result.error ?? "Não foi possível reabrir a produção.");
        return;
      }
      toast.success("Produção reaberta.");
      router.refresh();
    });
  };

  const isCompleted = order.production_status === "COMPLETED";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0" disabled={isPending}>
            <span className="sr-only">Abrir menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Ações</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setIsViewOpen(true)}>
            <Eye className="mr-2 h-4 w-4" />
            Ver detalhes
          </DropdownMenuItem>
          {!isCompleted && canProduce && (
            <DropdownMenuItem onClick={() => setIsProductionOpen(true)}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Concluir produção
            </DropdownMenuItem>
          )}
          {isCompleted && canEdit && !order.is_billed && (
            <DropdownMenuItem onClick={handleReopen}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Reabrir produção
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Editar
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem onClick={handleDelete} variant="destructive">
              <Trash className="mr-2 h-4 w-4" />
              Excluir
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhes do Pedido</DialogTitle>
          </DialogHeader>
          <OrderViewModal order={order} canEditPhotos={canProduce} />
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Pedido</DialogTitle>
          </DialogHeader>
          <OrderForm
            clients={lookup.clients}
            weights={lookup.weights}
            bagTypes={lookup.bagTypes}
            initialData={order}
            onSuccess={() => setIsEditOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={isProductionOpen} onOpenChange={setIsProductionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Concluir Produção</DialogTitle>
          </DialogHeader>
          <ProductionForm
            orderId={order.id}
            initialPhotos={order.production_photo_urls ?? []}
            onSuccess={() => setIsProductionOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export function createOrderColumns(
  lookup: LookupData,
  role: RoleType,
): ColumnDef<OrderWithDetails>[] {
  return [
    {
      accessorKey: "order_date",
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Data
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) =>
        new Date(row.getValue<string>("order_date")).toLocaleDateString(
          "pt-PT",
        ),
    },
    {
      id: "client_name",
      accessorFn: (row) => row.client?.name ?? "—",
      filterFn: "equalsString",
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="-ml-4"
        >
          Cliente
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
    },
    {
      id: "weight_name",
      accessorFn: (row) => row.weight?.name ?? "—",
      header: "Peso (kg)",
      filterFn: "equalsString",
    },
    {
      id: "bag_type_name",
      accessorFn: (row) => row.bag_type?.name ?? "—",
      header: "Tipo de Saca",
      filterFn: "equalsString",
    },
    {
      accessorKey: "oic",
      header: "OIC",
      cell: ({ row }) => row.getValue<string | null>("oic") || "—",
    },
    {
      accessorKey: "quantity",
      header: "Qtd.",
      cell: ({ row }) =>
        (row.getValue<number>("quantity") ?? 0).toLocaleString("pt-BR"),
    },
    {
      accessorKey: "production_status",
      filterFn: "equalsString",
      header: "Produção",
      cell: ({ row }) => {
        const status =
          row.getValue<"PENDING" | "COMPLETED">("production_status");
        return (
          <Badge
            variant="outline"
            className={
              status === "COMPLETED"
                ? "border-green-500 bg-green-50 text-green-700 font-medium"
                : "border-amber-400 bg-amber-50 text-amber-700 font-medium"
            }
          >
            {status === "COMPLETED" ? "Concluído" : "Pendente"}
          </Badge>
        );
      },
    },
    {
      id: "billing_status",
      accessorFn: (row) => (row.is_billed ? "BILLED" : "NOT_BILLED"),
      filterFn: "equalsString",
      header: "Cobrança",
      cell: ({ row }) => {
        const isBilled = row.original.is_billed;
        return (
          <Badge
            variant="outline"
            className={
              isBilled
                ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                : "border-gray-300 bg-gray-50 text-gray-600 font-medium"
            }
          >
            {isBilled ? "Faturado" : "Em aberto"}
          </Badge>
        );
      },
    },
    {
      accessorKey: "delivery_date",
      header: "Entrega",
      cell: ({ row }) => {
        const date = row.getValue<string | null>("delivery_date");
        return date ? new Date(date).toLocaleDateString("pt-PT") : "—";
      },
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <OrderActions order={row.original} lookup={lookup} role={role} />
      ),
    },
  ];
}
