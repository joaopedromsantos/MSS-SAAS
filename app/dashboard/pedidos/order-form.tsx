"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { FileText, Trash2, Upload } from "lucide-react";

import { createOrder, updateOrder } from "@/actions/orders";
import { createClient as createBrowserClient } from "@/lib/supabase/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STORAGE_BUCKET = "anexos_pedidos";

const orderFormSchema = z.object({
  client_id: z.uuid("Selecione um cliente"),
  weight_id: z.uuid("Selecione um peso"),
  bag_type_id: z.uuid("Selecione um tipo de saca"),
  oic: z.string().trim().optional().nullable(),
  quantity: z.number().int().positive("Quantidade deve ser maior que 0"),
  order_date: z.string().min(1, "Data do pedido é obrigatória"),
  delivery_date: z.string().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  artwork_url: z.string().trim().optional().nullable(),
});

type OrderFormValues = z.infer<typeof orderFormSchema>;

type OrderFormInitialData = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  oic: string | null;
  quantity: number;
  order_date: string;
  delivery_date: string | null;
  email: string | null;
  notes: string | null;
  artwork_url: string | null;
};

interface OrderFormProps {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
  initialData?: OrderFormInitialData | null;
  onSuccess?: () => void;
}

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function toIsoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(url);
}

function pathFromPublicUrl(url: string): string | null {
  const marker = `/${STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length).split("?")[0];
}

export function OrderForm({
  clients,
  weights,
  bagTypes,
  initialData,
  onSuccess,
}: OrderFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [artworkFileName, setArtworkFileName] = useState<string | null>(
    initialData?.artwork_url
      ? (pathFromPublicUrl(initialData.artwork_url)?.split("/").pop() ?? null)
      : null,
  );
  const [artworkPath, setArtworkPath] = useState<string | null>(
    initialData?.artwork_url
      ? pathFromPublicUrl(initialData.artwork_url)
      : null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const today = new Date().toISOString().slice(0, 10);

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: initialData
      ? {
          client_id: initialData.client_id,
          weight_id: initialData.weight_id,
          bag_type_id: initialData.bag_type_id,
          oic: initialData.oic ?? "",
          quantity: initialData.quantity,
          order_date: toDateInputValue(initialData.order_date) || today,
          delivery_date: toDateInputValue(initialData.delivery_date),
          email: initialData.email ?? "",
          notes: initialData.notes ?? "",
          artwork_url: initialData.artwork_url ?? "",
        }
      : {
          client_id: "",
          weight_id: "",
          bag_type_id: "",
          oic: "",
          quantity: 1,
          order_date: today,
          delivery_date: "",
          email: "",
          notes: "",
          artwork_url: "",
        },
  });

  async function handleArtworkUpload(file: File) {
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Arquivo maior que 25 MB. Reduza o tamanho e tente novamente.");
      return;
    }
    setIsUploading(true);
    try {
      const supabase = createBrowserClient();
      const ext = (file.name.split(".").pop() ?? "bin").toLowerCase();
      const path = `artes/${Date.now()}-${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || undefined,
        });

      if (uploadError) {
        console.error("[arte:upload]", uploadError);
        toast.error(
          `Erro ao enviar arte: ${uploadError.message}. ` +
            "Verifique se o bucket 'anexos_pedidos' existe e tem políticas de upload no Supabase.",
        );
        return;
      }

      const { data: publicData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(path);

      if (!publicData?.publicUrl) {
        toast.error(
          "Upload feito, mas não foi possível obter URL pública. " +
            "Confirme se o bucket 'anexos_pedidos' está marcado como público.",
        );
        return;
      }

      form.setValue("artwork_url", publicData.publicUrl, {
        shouldValidate: true,
      });
      setArtworkFileName(file.name);
      setArtworkPath(path);
      toast.success("Arte enviada!");
    } catch (err) {
      console.error("[arte:upload:exception]", err);
      toast.error(
        err instanceof Error
          ? `Erro inesperado ao enviar arte: ${err.message}`
          : "Erro inesperado ao enviar arte.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemoveArtwork() {
    setIsRemoving(true);
    try {
      if (artworkPath) {
        const supabase = createBrowserClient();
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .remove([artworkPath]);
        if (error) {
          toast.error(`Erro ao remover arte: ${error.message}`);
          return;
        }
      }
      form.setValue("artwork_url", "", { shouldValidate: true });
      setArtworkFileName(null);
      setArtworkPath(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Arte removida!");
    } finally {
      setIsRemoving(false);
    }
  }

  function onSubmit(data: OrderFormValues) {
    startTransition(async () => {
      try {
        const payload = {
          client_id: data.client_id,
          weight_id: data.weight_id,
          bag_type_id: data.bag_type_id,
          oic: data.oic?.trim() || null,
          quantity: data.quantity,
          order_date: toIsoDate(data.order_date) ?? new Date().toISOString(),
          delivery_date: toIsoDate(data.delivery_date),
          email: data.email?.trim() || null,
          notes: data.notes?.trim() || null,
          artwork_url: data.artwork_url?.trim() || null,
        };

        const isEdit = !!initialData?.id;
        const result = isEdit
          ? await updateOrder(initialData!.id, payload)
          : await createOrder(payload);

        if (result?.error) {
          toast.error(result.error);
          return;
        }

        toast.success(isEdit ? "Pedido atualizado!" : "Pedido criado!");

        if (isEdit) {
          form.reset();
          setArtworkFileName(null);
          setArtworkPath(null);
          router.refresh();
          if (onSuccess) onSuccess();
          return;
        }

        // Após criar: manter cliente/peso/tipo de saca, limpar restante
        form.reset(
          {
            client_id: data.client_id,
            weight_id: data.weight_id,
            bag_type_id: data.bag_type_id,
            oic: "",
            quantity: 1,
            order_date: today,
            delivery_date: "",
            email: "",
            notes: "",
            artwork_url: "",
          },
          { keepErrors: false, keepDirty: false, keepTouched: false },
        );
        setArtworkFileName(null);
        setArtworkPath(null);
        router.refresh();
      } catch {
        toast.error("Ocorreu um erro. Tente novamente.");
      }
    });
  }

  const artworkUrl = form.watch("artwork_url");
  const disabled = isPending || isUploading || isRemoving;
  const artworkIsImage = !!artworkUrl && isImageUrl(artworkUrl);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="client_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cliente</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full" disabled={disabled}>
                    <SelectValue placeholder="Selecionar cliente" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="weight_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Peso (kg)</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger className="w-full" disabled={disabled}>
                      <SelectValue placeholder="Selecionar" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {weights.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} kg
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="bag_type_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo de Saca</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger className="w-full" disabled={disabled}>
                      <SelectValue placeholder="Selecionar" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {bagTypes.map((bt) => (
                      <SelectItem key={bt.id} value={bt.id}>
                        {bt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="quantity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Quantidade</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="0"
                    disabled={disabled}
                    {...field}
                    onChange={(e) =>
                      field.onChange(parseInt(e.target.value, 10) || 0)
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="oic"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  OIC{" "}
                  <span className="text-muted-foreground text-xs">
                    (opcional)
                  </span>
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="Ex: 12345"
                    disabled={disabled}
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="order_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Data do Pedido</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    disabled={disabled}
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="delivery_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Data de Entrega{" "}
                  <span className="text-muted-foreground text-xs">
                    (opcional)
                  </span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    disabled={disabled}
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Contato{" "}
                <span className="text-muted-foreground text-xs">
                  (opcional)
                </span>
              </FormLabel>
              <FormControl>
                <Input
                  type="text"
                  placeholder="Email, telefone ou link"
                  disabled={disabled}
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Observações{" "}
                <span className="text-muted-foreground text-xs">
                  (opcional)
                </span>
              </FormLabel>
              <FormControl>
                <textarea
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="Detalhes adicionais"
                  disabled={disabled}
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormItem>
          <FormLabel>
            Arte{" "}
            <span className="text-muted-foreground text-xs">(opcional)</span>
          </FormLabel>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleArtworkUpload(file);
            }}
          />

          {artworkUrl ? (
            <div className="rounded-md border bg-muted/30 p-3 space-y-2">
              {artworkIsImage ? (
                <a
                  href={artworkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={artworkUrl}
                    alt="Pré-visualização da arte"
                    className="max-h-48 w-auto rounded border bg-white object-contain"
                    onError={(e) => {
                      console.error("[arte:image:load_failed]", artworkUrl);
                      const img = e.currentTarget;
                      img.style.display = "none";
                      const fallback = img.nextElementSibling as HTMLElement | null;
                      if (fallback) fallback.style.display = "block";
                    }}
                  />
                  <p
                    className="text-xs text-red-600"
                    style={{ display: "none" }}
                  >
                    Não foi possível carregar a pré-visualização. Verifique se o
                    bucket é público no Supabase.
                  </p>
                </a>
              ) : (
                <a
                  href={artworkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-sm text-foreground hover:text-primary"
                >
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <span className="truncate">
                    {artworkFileName ?? "Ver arte"}
                  </span>
                </a>
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {isUploading ? "A enviar..." : "Substituir"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700"
                  disabled={disabled}
                  onClick={handleRemoveArtwork}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {isRemoving ? "A remover..." : "Remover"}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-2 h-4 w-4" />
              {isUploading ? "A enviar..." : "Enviar arte"}
            </Button>
          )}
        </FormItem>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={disabled}>
            {isPending
              ? "A guardar..."
              : initialData
                ? "Guardar alterações"
                : "Criar pedido"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
