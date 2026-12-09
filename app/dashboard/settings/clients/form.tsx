"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, Trash2, Upload, User } from "lucide-react";

import { createClient, updateClient } from "@/actions/clients";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image-compression";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CreateClientInput, createClientSchema } from "@/lib/validations";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const STORAGE_BUCKET = "anexos_pedidos";

type ClientFormData = CreateClientInput & { id?: string };

interface ClientFormProps {
  initialData?: ClientFormData | null;
  onSuccess?: () => void;
}

export function ClientForm({ initialData, onSuccess }: ClientFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(
    initialData?.logo_url ?? null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CreateClientInput>({
    resolver: zodResolver(createClientSchema),
    defaultValues: initialData || { name: "", logo_url: null },
  });

  async function handleLogoUpload(files: FileList) {
    const file = files[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const compressed = await compressImage(file);
      const supabase = createBrowserClient();
      const ext = (compressed.name.split(".").pop() ?? "jpg").toLowerCase();
      const clientId = initialData?.id ?? crypto.randomUUID();
      const path = `logos_clientes/${clientId}/${Date.now()}.${ext}`;

      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, compressed, { cacheControl: "3600", upsert: false, contentType: compressed.type });

      if (error) {
        toast.error(`Erro ao enviar logo: ${error.message}`);
        return;
      }

      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
      if (!pub?.publicUrl) {
        toast.error("Upload feito, mas não foi possível obter URL pública.");
        return;
      }

      setLogoUrl(pub.publicUrl);
      form.setValue("logo_url", pub.publicUrl);
      toast.success("Logo enviado!");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  }

  function handleRemoveLogo() {
    setLogoUrl(null);
    form.setValue("logo_url", null);
  }

  function onSubmit(data: CreateClientInput) {
    startTransition(async () => {
      try {
        const payload = { ...data, logo_url: logoUrl ?? null };
        const result = initialData?.id
          ? await updateClient(initialData.id, payload)
          : await createClient(payload);

        if (result?.error) {
          toast.error(result.error);
          return;
        }

        toast.success(initialData ? "Cliente atualizado!" : "Cliente criado!");
        form.reset();
        router.refresh();
        if (onSuccess) onSuccess();
      } catch {
        toast.error("Algo correu mal. Tente novamente.");
      }
    });
  }

  const disabled = isPending || isUploading;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Logo upload */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Logo da Empresa{" "}
            <span className="text-muted-foreground text-xs">(opcional)</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files && handleLogoUpload(e.target.files)}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => e.target.files && handleLogoUpload(e.target.files)}
          />

          {logoUrl ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt="Logo da empresa"
                className="h-16 w-16 rounded-md border object-cover bg-muted"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700"
                disabled={disabled}
                onClick={handleRemoveLogo}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                Remover logo
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="h-16 w-16 rounded-md border bg-muted flex items-center justify-center">
                <User className="h-8 w-8 text-muted-foreground" />
              </div>
              <div className="flex flex-col gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {isUploading ? "Enviando..." : "Escolher imagem"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera className="mr-2 h-4 w-4" />
                  Tirar foto
                </Button>
              </div>
            </div>
          )}
        </div>

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome da Empresa / Cliente</FormLabel>
              <FormControl>
                <Input
                  placeholder="ex: Fazenda Primavera"
                  disabled={disabled}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end space-x-2 pt-4">
          <Button type="submit" disabled={disabled}>
            {isPending
              ? "Salvando..."
              : initialData
                ? "Guardar alterações"
                : "Criar cliente"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
