"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { Camera, FileText, Trash2, Upload } from "lucide-react";

import { createOrder, updateOrder } from "@/actions/orders";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image-compression";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuantityInput } from "@/components/ui/quantity-input";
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
  artwork_urls: z.array(z.string()),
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
  artwork_urls: string[];
  production_photo_urls: string[];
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

function fileNameFromUrl(url: string): string {
  const path = pathFromPublicUrl(url);
  if (!path) return url.split("/").pop() ?? url;
  return path.split("/").pop() ?? path;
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
  const [removingUrl, setRemovingUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);
  const photoCameraInputRef = useRef<HTMLInputElement>(null);
  const [productionPhotoUrls, setProductionPhotoUrls] = useState<string[]>(
    initialData?.production_photo_urls ?? [],
  );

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
          artwork_urls: initialData.artwork_urls ?? [],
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
          artwork_urls: [],
        },
  });

  async function uploadSingleFile(file: File): Promise<string | null> {
    const fileToUpload = await compressImage(file);
    if (fileToUpload.size > 25 * 1024 * 1024) {
      toast.error(
        `"${file.name}" maior que 25 MB. Reduza o tamanho e tente novamente.`,
      );
      return null;
    }
    const supabase = createBrowserClient();
    const ext = (fileToUpload.name.split(".").pop() ?? "bin").toLowerCase();
    const path = `artes/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, fileToUpload, {
        cacheControl: "3600",
        upsert: false,
        contentType: fileToUpload.type || undefined,
      });

    if (uploadError) {
      console.error("[arte:upload]", uploadError);
      toast.error(
        `Erro ao enviar "${file.name}": ${uploadError.message}. ` +
          "Verifique se o bucket 'anexos_pedidos' tem políticas de upload.",
      );
      return null;
    }

    const { data: publicData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(path);

    if (!publicData?.publicUrl) {
      toast.error(
        "Upload feito, mas não foi possível obter URL pública. " +
          "Confirme se o bucket 'anexos_pedidos' está marcado como público.",
      );
      return null;
    }

    return publicData.publicUrl;
  }

  async function handleArtworkUpload(files: FileList) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of list) {
        const url = await uploadSingleFile(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        const current = form.getValues("artwork_urls") ?? [];
        form.setValue("artwork_urls", [...current, ...uploaded], {
          shouldValidate: true,
        });
        toast.success(
          uploaded.length === 1
            ? "Arte enviada!"
            : `${uploaded.length} artes enviadas!`,
        );
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemoveArtwork(url: string) {
    setRemovingUrl(url);
    try {
      const path = pathFromPublicUrl(url);
      if (path) {
        const supabase = createBrowserClient();
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .remove([path]);
        if (error) {
          toast.error(`Erro ao remover arte: ${error.message}`);
          return;
        }
      }
      const current = form.getValues("artwork_urls") ?? [];
      form.setValue(
        "artwork_urls",
        current.filter((u) => u !== url),
        { shouldValidate: true },
      );
      toast.success("Arte removida!");
    } finally {
      setRemovingUrl(null);
    }
  }

  async function handleProductionPhotoUpload(files: FileList) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploading(true);
    try {
      const supabase = createBrowserClient();
      const uploaded: string[] = [];
      for (const file of list) {
        const compressed = await compressImage(file);
        const ext = (compressed.name.split(".").pop() ?? "jpg").toLowerCase();
        const path = `producao/${initialData!.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(path, compressed, { cacheControl: "3600", upsert: false, contentType: compressed.type });
        if (error) { toast.error(`Erro: ${error.message}`); continue; }
        const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
        if (pub?.publicUrl) uploaded.push(pub.publicUrl);
      }
      if (uploaded.length > 0) {
        setProductionPhotoUrls((prev) => [...prev, ...uploaded]);
        toast.success(uploaded.length === 1 ? "Foto adicionada!" : `${uploaded.length} fotos adicionadas!`);
      }
    } finally {
      setIsUploading(false);
      if (photoFileInputRef.current) photoFileInputRef.current.value = "";
      if (photoCameraInputRef.current) photoCameraInputRef.current.value = "";
    }
  }

  async function handleRemoveProductionPhoto(url: string) {
    setRemovingUrl(url);
    try {
      const path = pathFromPublicUrl(url);
      if (path) {
        const supabase = createBrowserClient();
        const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([path]);
        if (error) { toast.error(`Erro ao remover foto: ${error.message}`); return; }
      }
      setProductionPhotoUrls((prev) => prev.filter((u) => u !== url));
      toast.success("Foto removida!");
    } finally {
      setRemovingUrl(null);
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
          artwork_urls: data.artwork_urls ?? [],
          ...(initialData?.id ? { production_photo_urls: productionPhotoUrls } : {}),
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
            artwork_urls: [],
          },
          { keepErrors: false, keepDirty: false, keepTouched: false },
        );
        router.refresh();
      } catch {
        toast.error("Ocorreu um erro. Tente novamente.");
      }
    });
  }

  const artworkUrls = form.watch("artwork_urls") ?? [];
  const disabled = isPending || isUploading || removingUrl !== null;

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
                  <QuantityInput
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                    disabled={disabled}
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
            Artes{" "}
            <span className="text-muted-foreground text-xs">
              (opcional — pode enviar múltiplas)
            </span>
          </FormLabel>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = e.target.files;
              if (files && files.length > 0) handleArtworkUpload(files);
            }}
          />

          {artworkUrls.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {artworkUrls.map((url) => {
                const isImage = isImageUrl(url);
                const removing = removingUrl === url;
                return (
                  <div
                    key={url}
                    className="rounded-md border bg-muted/30 p-2 space-y-2"
                  >
                    {isImage ? (
                      <a href={url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="Pré-visualização"
                          className="h-24 w-full rounded border bg-white object-contain"
                          onError={(e) => {
                            const img = e.currentTarget;
                            img.style.display = "none";
                          }}
                        />
                      </a>
                    ) : (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-24 items-center justify-center gap-2 rounded border bg-white text-xs text-foreground hover:text-primary"
                      >
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <span className="truncate max-w-[120px]">
                          {fileNameFromUrl(url)}
                        </span>
                      </a>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-full text-red-600 hover:text-red-700 text-xs"
                      disabled={disabled}
                      onClick={() => handleRemoveArtwork(url)}
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      {removing ? "A remover..." : "Remover"}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading
              ? "A enviar..."
              : artworkUrls.length === 0
                ? "Enviar arte(s)"
                : "Adicionar mais"}
          </Button>
        </FormItem>

        {/* Fotos de produção — apenas no modo edição */}
        {!!initialData?.id && (
          <FormItem>
            <FormLabel>
              Fotos da Produção{" "}
              <span className="text-muted-foreground text-xs font-normal">
                (opcional — pode enviar múltiplas)
              </span>
            </FormLabel>

            <input
              ref={photoFileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleProductionPhotoUpload(e.target.files)}
            />
            <input
              ref={photoCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files && handleProductionPhotoUpload(e.target.files)}
            />

            {productionPhotoUrls.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {productionPhotoUrls.map((url) => {
                  const removing = removingUrl === url;
                  return (
                    <div key={url} className="rounded-md border bg-muted/30 p-2 space-y-2">
                      <a href={url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="Foto de produção"
                          className="h-24 w-full rounded border bg-white object-contain"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 w-full text-red-600 hover:text-red-700 text-xs"
                        disabled={disabled}
                        onClick={() => handleRemoveProductionPhoto(url)}
                      >
                        <Trash2 className="mr-1 h-3 w-3" />
                        {removing ? "A remover..." : "Remover"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => photoFileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                {isUploading ? "A enviar..." : "Adicionar foto"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => photoCameraInputRef.current?.click()}
              >
                <Camera className="mr-2 h-4 w-4" />
                Tirar foto
              </Button>
            </div>
          </FormItem>
        )}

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
